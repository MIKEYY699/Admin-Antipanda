'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { checkIsAdmin, countPending } from '@/lib/api';
import { errorText } from '@/lib/format';
import { useLiveRefresh } from '@/lib/hooks';

interface AuthValue {
  loading: boolean;
  session: Session | null;
  isAdmin: boolean;
  email: string;
  pending: number;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshPending: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pending, setPending] = useState(0);

  const refreshPending = useCallback(async () => {
    try {
      setPending(await countPending());
    } catch {
      // The badge is a convenience; ignore failures.
    }
  }, []);

  useLiveRefresh(refreshPending, isAdmin);

  const applySession = useCallback(
    async (next: Session | null) => {
      setSession(next);
      if (!next) {
        setIsAdmin(false);
        setPending(0);
        setLoading(false);
        return;
      }
      try {
        const admin = await checkIsAdmin();
        setIsAdmin(admin);
        if (admin) await refreshPending();
      } catch {
        setIsAdmin(false);
      }
      setLoading(false);
    },
    [refreshPending]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => applySession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      // Token refreshes keep the same person signed in, so nothing to re-check.
      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') return;
      // Never call the database directly inside this callback: hand off to the next tick.
      setTimeout(() => applySession(next), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [applySession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    let admin = false;
    try {
      admin = await checkIsAdmin();
    } catch (e) {
      await supabase.auth.signOut();
      throw new Error(errorText(e));
    }
    if (!admin) {
      await supabase.auth.signOut();
      throw new Error('This account is not a DirectBite administrator. Ask an existing admin to add you.');
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{ loading, session, isAdmin, email: session?.user.email ?? '', pending, signIn, signOut, refreshPending }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
