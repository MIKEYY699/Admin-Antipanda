'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/components/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Button, Field, Input } from '@/components/ui';
import { errorText } from '@/lib/format';

export default function LoginPage() {
  const { signIn, session, isAdmin, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session && isAdmin) router.replace('/dashboard');
  }, [loading, session, isAdmin, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
      router.replace('/dashboard');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-side p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand">
            <UtensilsCrossed />
          </span>
          <span className="text-xl font-extrabold">DirectBite</span>
        </div>
        <div>
          <h2 className="max-w-md text-4xl font-extrabold leading-tight">Run the whole marketplace from one place.</h2>
          <p className="mt-4 max-w-md text-white/60">
            Approve restaurants, pause or continue them when needed, watch orders live and decide who gets the best spot in the app.
          </p>
        </div>
        <p className="text-xs text-white/40">Admin access only</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold">Admin sign in</h1>
            <p className="mt-1 text-sm text-muted">Use the email and password of your administrator account.</p>
          </div>

          {!isSupabaseConfigured && (
            <p className="rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger">
              The database address is missing. Check the .env.local file and restart the app.
            </p>
          )}

          <Field label="Email">
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input type="email" required autoComplete="email" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </Field>
          <Field label="Password">
            <div className="relative">
              <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                type="password"
                required
                autoComplete="current-password"
                className="pl-9"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </Field>

          {error && <p className="rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger">{error}</p>}

          <Button type="submit" loading={busy} className="w-full" disabled={!isSupabaseConfigured}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
