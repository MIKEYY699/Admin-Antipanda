'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, BarChart3, GalleryHorizontal, LayoutDashboard, LogOut, MapPin, Megaphone, Menu, Receipt, ShieldAlert, Store, Users, UtensilsCrossed, X } from 'lucide-react';
import { useAuth } from '@/components/auth';
import { Badge, Button, Spinner, cn } from '@/components/ui';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/restaurants', label: 'Restaurants', icon: Store, badge: true },
  { href: '/orders', label: 'Orders', icon: Receipt },
  { href: '/reports', label: 'Sales reports', icon: BarChart3 },
  { href: '/promotions', label: 'Priority & offers', icon: Megaphone },
  { href: '/banners', label: 'Home cards', icon: GalleryHorizontal },
  { href: '/area', label: 'Delivery area', icon: MapPin },
  { href: '/activity', label: 'Activity log', icon: Activity },
  { href: '/team', label: 'Team', icon: Users },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const { loading, session, isAdmin, email, pending, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !session) router.replace('/login');
  }, [loading, session, router]);

  useEffect(() => setOpen(false), [pathname]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <ShieldAlert />
        </span>
        <div>
          <h1 className="text-xl font-extrabold">You are not an administrator</h1>
          <p className="mt-1 max-w-md text-sm text-muted">
            {email} does not have admin access. Ask an existing admin to add you, then sign in again.
          </p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
      </div>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-side text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand">
          <UtensilsCrossed size={20} />
        </span>
        <div className="leading-tight">
          <p className="text-base font-extrabold">DirectBite</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Admin</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
              )}
            >
              <Icon size={18} />
              <span className="flex-1">{item.label}</span>
              {item.badge && pending > 0 && <Badge tone="brand" className="!bg-brand !text-white">{pending}</Badge>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-xs text-white/50">Signed in as</p>
        <p className="mb-3 truncate text-sm font-semibold">{email}</p>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/15"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-black/5">
          <Menu size={20} />
        </button>
        <span className="font-extrabold">DirectBite Admin</span>
        {pending > 0 && <Badge tone="brand" className="ml-auto">{pending} pending</Badge>}
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-white/70 hover:bg-white/10"
            >
              <X size={18} />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
