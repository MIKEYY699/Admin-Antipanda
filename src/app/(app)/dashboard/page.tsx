'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, RefreshCw, Receipt, Store, TrendingUp, Clock } from 'lucide-react';
import { getDashboardStats, listRestaurants } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { compact, money, timeAgo } from '@/lib/format';
import { Button, Card, EmptyState, ErrorBox, PageHeader, PlatformBadge, Spinner } from '@/components/ui';
import { BreakdownBar, RevenueChart } from '@/components/charts';
import RestaurantActions from '@/components/RestaurantActions';

function Kpi({ icon, label, value, sub, tone = 'brand', href }: { icon: React.ReactNode; label: string; value: string; sub?: string; tone?: 'brand' | 'success' | 'warn' | 'info'; href?: string }) {
  const tones = { brand: 'bg-brand-soft text-brand', success: 'bg-success-soft text-success', warn: 'bg-warn-soft text-warn', info: 'bg-info-soft text-info' };
  const body = (
    <Card className="h-full p-5 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default function DashboardPage() {
  const stats = useAsync(getDashboardStats, [], { live: true });
  const restaurants = useAsync(listRestaurants, [], { live: true });

  const refresh = () => {
    stats.reload(true);
    restaurants.reload(true);
  };

  if (stats.loading && !stats.data) return <Spinner />;
  if (stats.error && !stats.data) return <ErrorBox message={stats.error} onRetry={() => stats.reload()} />;
  const s = stats.data!;
  const pendingList = (restaurants.data ?? []).filter((r) => r.platform_status === 'pending').slice(0, 5);
  const totalStatuses = Object.values(s.order_status).reduce((a, b) => a + (b ?? 0), 0);
  const attention = s.restaurants.pending ?? 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="How DirectBite is doing right now."
        actions={
          <Button variant="secondary" onClick={refresh}>
            <RefreshCw size={15} /> Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<Store size={18} />} label="Live restaurants" value={String(s.restaurants.active ?? 0)} sub={`${s.restaurants.paused ?? 0} paused · ${s.restaurants.cancelled ?? 0} cancelled`} tone="success" href="/restaurants" />
        <Kpi icon={<Clock size={18} />} label="Waiting for approval" value={String(s.restaurants.pending ?? 0)} sub={attention > 0 ? 'Review and approve them' : 'Nothing waiting'} tone="warn" href="/restaurants" />
        <Kpi icon={<Receipt size={18} />} label="Orders today" value={String(s.orders.today)} sub={`${s.orders.week} in the last 7 days`} tone="info" href="/orders" />
        <Kpi icon={<TrendingUp size={18} />} label="Sales today" value={money(s.revenue.today)} sub={`${money(s.revenue.week)} in the last 7 days`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="font-extrabold">Last 14 days</h2>
              <p className="text-sm text-muted">Bars show sales, the number underneath is the order count.</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">30-day sales</p>
              <p className="text-lg font-extrabold">{money(s.revenue.month)}</p>
            </div>
          </div>
          <RevenueChart data={s.series} />
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-extrabold">Needs attention</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-3">
              {attention > 0 ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warn" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />}
              <span>
                {attention > 0 ? (
                  <>
                    <Link href="/restaurants" className="font-bold text-brand hover:underline">{attention} restaurant{attention > 1 ? 's' : ''}</Link> waiting for approval
                  </>
                ) : (
                  'No restaurants waiting for approval'
                )}
              </span>
            </li>
            <li className="flex items-start gap-3">
              {s.orders.stuck > 0 ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />}
              <span>
                {s.orders.stuck > 0 ? (
                  <>
                    <Link href="/orders?status=placed" className="font-bold text-brand hover:underline">{s.orders.stuck} order{s.orders.stuck > 1 ? 's' : ''}</Link> not accepted for over 15 minutes
                  </>
                ) : (
                  'Every new order is being handled'
                )}
              </span>
            </li>
            <li className="flex items-start gap-3">
              {(s.restaurants.paused ?? 0) > 0 ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-info" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />}
              <span>{(s.restaurants.paused ?? 0) > 0 ? `${s.restaurants.paused} restaurant(s) currently paused` : 'No paused restaurants'}</span>
            </li>
          </ul>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Orders by status (30 days)</p>
            <div className="space-y-3">
              <BreakdownBar label="Delivered" value={s.order_status.delivered ?? 0} total={totalStatuses} color="#2E7D5B" />
              <BreakdownBar label="In progress" value={(s.order_status.placed ?? 0) + (s.order_status.confirmed ?? 0) + (s.order_status.preparing ?? 0) + (s.order_status.on_the_way ?? 0)} total={totalStatuses} color="#B26A00" />
              <BreakdownBar label="Cancelled" value={s.order_status.cancelled ?? 0} total={totalStatuses} color="#C62828" />
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-extrabold">Top restaurants</h2>
            <span className="text-xs font-semibold text-muted">last 30 days</span>
          </div>
          {s.top.length === 0 ? (
            <EmptyState title="No orders yet" message="Top restaurants appear here once customers start ordering." />
          ) : (
            <div className="tbl-scroll mt-3">
              <table className="tbl">
                <thead>
                  <tr><th>#</th><th>Restaurant</th><th className="text-right">Orders</th><th className="text-right">Sales</th></tr>
                </thead>
                <tbody>
                  {s.top.map((t, i) => (
                    <tr key={t.id}>
                      <td className="text-muted">{i + 1}</td>
                      <td><Link href={`/restaurants/${t.id}`} className="font-semibold">{t.name}</Link></td>
                      <td className="text-right">{t.orders}</td>
                      <td className="text-right font-semibold">{money(t.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-extrabold">Waiting for approval</h2>
            <Link href="/restaurants" className="flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              All restaurants <ArrowRight size={14} />
            </Link>
          </div>
          {pendingList.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={22} />} title="All caught up" message="New restaurants registered by owners show up here for approval." />
          ) : (
            <ul className="mt-3 divide-y divide-line/70">
              {pendingList.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link href={`/restaurants/${r.id}`} className="block truncate font-semibold hover:text-brand">{r.name}</Link>
                    <p className="truncate text-xs text-muted">{r.owner_email ?? 'No owner'} · registered {timeAgo(r.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PlatformBadge status={r.platform_status} />
                    <RestaurantActions restaurant={r} onDone={refresh} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <p className="mt-6 text-center text-xs text-muted">Orders so far: {compact(s.orders.total)} · All-time sales: {money(s.revenue.total)}</p>
    </>
  );
}
