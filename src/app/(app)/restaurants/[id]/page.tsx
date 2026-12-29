'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BadgeCheck, ExternalLink, Sparkles, Store } from 'lucide-react';
import { getAdminNote, getMenu, getRestaurant, listAudit, listOrders, listRestaurants, saveAdminNote } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { dateOnly, dateTime, errorText, money, timeAgo } from '@/lib/format';
import { Badge, Button, Card, EmptyState, ErrorBox, Field, OperatingBadge, OrderBadge, PlatformBadge, Spinner, Tabs, Textarea, useToast } from '@/components/ui';
import RestaurantActions from '@/components/RestaurantActions';
import RestaurantForm from '@/components/RestaurantForm';
import { AuditList } from '@/components/AuditList';

type Tab = 'details' | 'menu' | 'orders' | 'activity';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas px-4 py-3">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold">{value}</p>
    </div>
  );
}

export default function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('details');

  const full = useAsync(() => getRestaurant(id), [id]);
  const summary = useAsync(async () => (await listRestaurants()).find((r) => r.id === id) ?? null, [id]);
  const note = useAsync(() => getAdminNote(id), [id]);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  useEffect(() => {
    if (note.data !== null) setNoteText(note.data);
  }, [note.data]);

  const reloadAll = () => {
    full.reload(true);
    summary.reload(true);
  };

  if ((full.loading || summary.loading) && !full.data) return <Spinner />;
  if (full.error && !full.data) return <ErrorBox message={full.error} onRetry={() => full.reload()} />;
  const r = full.data;
  const s = summary.data;
  if (!r) return <ErrorBox message="Restaurant not found." />;

  return (
    <>
      <Link href="/restaurants" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={15} /> Restaurants
      </Link>

      <Card className="mb-6 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.image ? <img src={r.image} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-brand-soft text-brand"><Store /></span>}
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
                {r.name}
                {r.verified && <BadgeCheck size={20} className="text-info" aria-label="Verified" />}
                {r.featured && <Sparkles size={18} className="text-warn" aria-label="Featured" />}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <PlatformBadge status={r.platform_status} />
                <OperatingBadge status={r.status} />
                {r.priority > 0 && <Badge tone="warn">Priority {r.priority}</Badge>}
                <span className="text-sm text-muted">{r.cuisines.join(' · ')}</span>
              </div>
            </div>
          </div>
          <RestaurantActions restaurant={r} onDone={reloadAll} size="md" />
        </div>
        {r.status_reason && (r.platform_status === 'paused' || r.platform_status === 'cancelled') && (
          <p className="mt-4 rounded-lg bg-canvas px-4 py-3 text-sm">
            <span className="font-bold">Reason shown to the owner: </span>
            {r.status_reason}
            <span className="text-muted"> · {dateTime(r.status_changed_at)}</span>
          </p>
        )}
        {r.platform_status === 'pending' && (
          <p className="mt-4 rounded-lg bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
            This restaurant is waiting for your approval. Customers cannot see it yet.
          </p>
        )}
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'details', label: 'Details' },
          { id: 'menu', label: 'Menu', count: s?.menu_items },
          { id: 'orders', label: 'Orders', count: s?.orders_total },
          { id: 'activity', label: 'Activity' },
        ]}
      />

      <div className="mt-6">
        {tab === 'details' && (
          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            {/* The form copies its starting values once, so wait until the owner's email is known. */}
            {summary.loading && !s ? (
              <Spinner />
            ) : summary.error && !s ? (
              <ErrorBox message={summary.error} onRetry={() => summary.reload()} />
            ) : (
              <RestaurantForm mode="edit" restaurant={r} ownerEmail={s?.owner_email ?? null} onSaved={reloadAll} />
            )}
            <div className="space-y-6">
              <Card className="p-5">
                <h3 className="mb-3 font-extrabold">Performance</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Orders (30d)" value={String(s?.orders_30d ?? 0)} />
                  <Stat label="Sales (30d)" value={money(s?.revenue_30d)} />
                  <Stat label="All orders" value={String(s?.orders_total ?? 0)} />
                  <Stat label="All sales" value={money(s?.revenue_total)} />
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">Last order</dt><dd className="font-semibold">{timeAgo(s?.last_order_at ?? null)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Registered</dt><dd className="font-semibold">{dateOnly(r.created_at)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Dishes on menu</dt><dd className="font-semibold">{s?.menu_items ?? 0}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Web address</dt><dd className="truncate font-semibold">/{r.slug}</dd></div>
                </dl>
              </Card>
              <Card className="p-5">
                <h3 className="mb-1 font-extrabold">Private notes</h3>
                <p className="mb-3 text-xs text-muted">Only admins can see these.</p>
                <Field label="Note"><Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="e.g. Called the owner on Monday, documents received." /></Field>
                <Button className="mt-3" size="sm" variant="secondary" loading={savingNote} onClick={async () => {
                  setSavingNote(true);
                  try { await saveAdminNote(id, noteText); toast.success('Note saved.'); } catch (e) { toast.error(errorText(e)); } finally { setSavingNote(false); }
                }}>Save note</Button>
              </Card>
            </div>
          </div>
        )}
        {tab === 'menu' && <MenuTab id={id} />}
        {tab === 'orders' && <OrdersTab id={id} />}
        {tab === 'activity' && <ActivityTab id={id} />}
      </div>
    </>
  );
}

function MenuTab({ id }: { id: string }) {
  const { data, loading, error, reload } = useAsync(() => getMenu(id), [id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!data || data.items.length === 0) return <Card><EmptyState title="No dishes yet" message="The owner has not added a menu. They manage it from the owner app." /></Card>;
  return (
    <div className="space-y-5">
      {data.categories.map((c) => {
        const items = data.items.filter((i) => i.category_id === c.id);
        return (
          <Card key={c.id}>
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h3 className="font-extrabold">{c.label}</h3>
              <span className="text-xs font-semibold text-muted">{items.length} dishes</span>
            </div>
            {items.length === 0 ? <p className="px-5 py-4 text-sm text-muted">No dishes in this category.</p> : (
              <ul className="divide-y divide-line/70">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{i.name}{i.popular && <span className="ml-2 text-xs text-warn">🔥 popular</span>}</p>
                      {i.description && <p className="truncate text-xs text-muted">{i.description}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {i.stock !== 'in' && <Badge tone={i.stock === 'out' ? 'danger' : 'warn'}>{i.stock === 'out' ? 'Sold out' : 'Low stock'}</Badge>}
                      <div className="text-right text-sm">
                        {i.promo_price !== null && i.promo_price < i.price ? (<><span className="font-bold text-brand">{money(i.promo_price)}</span> <span className="text-muted line-through">{money(i.price)}</span></>) : <span className="font-bold">{money(i.price)}</span>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function OrdersTab({ id }: { id: string }) {
  const { data, loading, error, reload } = useAsync(() => listOrders({ restaurantId: id, limit: 50 }), [id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!data || data.length === 0) return <Card><EmptyState title="No orders yet" message="Orders for this restaurant will be listed here." /></Card>;
  return (
    <Card>
      <div className="tbl-scroll">
        <table className="tbl">
          <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Status</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {data.map((o) => (
              <tr key={o.id}>
                <td className="font-semibold">#{o.reference}</td>
                <td>{o.customer_name ?? '—'}<span className="block text-xs text-muted">{o.customer_phone ?? ''}</span></td>
                <td className="whitespace-nowrap text-muted">{dateTime(o.placed_at)}</td>
                <td><OrderBadge status={o.status} /></td>
                <td className="text-right font-semibold">{money(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-line px-5 py-3 text-right"><Link href="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">All orders <ExternalLink size={13} /></Link></div>
    </Card>
  );
}

function ActivityTab({ id }: { id: string }) {
  const { data, loading, error, reload } = useAsync(() => listAudit({ entityType: 'restaurant', entityId: id, limit: 100 }), [id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  return <Card><AuditList entries={data ?? []} /></Card>;
}
