'use client';

import React, { useState } from 'react';
import { ArrowUp, BadgeCheck, Sparkles, Tag } from 'lucide-react';
import { listOffers, listRestaurants, setPlacement, setRestaurantPlacements, updateOffer } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { errorText } from '@/lib/format';
import type { Offer, RestaurantSummary } from '@/lib/types';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, PageHeader, PlatformBadge, Spinner, Tabs, Toggle, useToast } from '@/components/ui';

function PriorityInput({ value, onSave }: { value: number; onSave: (n: number) => Promise<void> }) {
  const [text, setText] = useState(String(value));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  React.useEffect(() => setText(String(value)), [value]);

  async function commit() {
    setError('');
    const n = parseInt(text, 10);
    if (Number.isNaN(n) || n < 0 || n > 1000) {
      setError('Enter a number from 0 to 1000.');
      setText(String(value));
      return;
    }
    if (n === value) return;
    setBusy(true);
    try {
      await onSave(n);
      setText(String(n));
    } catch {
      setText(String(value));
      setError('Could not save this value.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Input
        inputMode="numeric"
        className="!w-20 text-center"
        value={text}
        disabled={busy}
        aria-label="Priority"
        aria-invalid={Boolean(error)}
        onChange={(e) => {
          setError('');
          setText(e.target.value.replace(/\D/g, ''));
        }}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

function RestaurantPlacement() {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(listRestaurants);
  const [savingId, setSavingId] = React.useState<string | null>(null);
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorBox message={error} onRetry={() => reload()} />;

  const live = (data ?? [])
    .filter((r) => r.platform_status === 'active')
    .sort((a, b) => b.priority - a.priority || a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name));

  async function change(r: RestaurantSummary, priority: number, featured: boolean) {
    setSavingId(r.id);
    try {
      await setPlacement(r.id, priority, featured);
      setData((current) => current?.map((row) => row.id === r.id ? { ...row, priority, featured } : row) ?? null);
      toast.success(`Saved for ${r.name}.`);
      await reload(true);
    } catch (e) {
      toast.error(errorText(e));
      await reload(true);
    } finally {
      setSavingId(null);
    }
  }

  async function moveToTop(r: RestaurantSummary) {
    setSavingId(r.id);
    try {
      const reordered = [r, ...live.filter((row) => row.id !== r.id)];
      const updates = reordered.map((row, index) => ({
        id: row.id,
        priority: Math.max(0, 1000 - index * 10),
        featured: row.featured,
      }));
      await setRestaurantPlacements(updates);
      setData((current) => current?.map((row) => {
        const update = updates.find((item) => item.id === row.id);
        return update ? { ...row, priority: update.priority } : row;
      }) ?? null);
      toast.success(`${r.name} moved to the top.`);
      await reload(true);
    } catch (e) {
      toast.error(errorText(e));
      await reload(true);
    } finally {
      setSavingId(null);
    }
  }

  if (live.length === 0) return <Card><EmptyState title="No live restaurants yet" message="Approve a restaurant first, then decide where it appears." /></Card>;

  return (
    <Card>
      <div className="border-b border-line px-5 py-4 text-sm text-muted">
        Customers see restaurants from the <b>highest priority number</b> down. Ties keep the restaurant's join order.
        Mark a restaurant <b>Featured</b> to flag it as promoted.
      </div>
      <div className="tbl-scroll">
        <table className="tbl">
          <thead><tr><th>Position</th><th>Restaurant</th><th>Priority</th><th>Featured</th><th className="text-right">Quick action</th></tr></thead>
          <tbody>
            {live.map((r, i) => (
              <tr key={r.id}>
                <td className="w-20 font-extrabold text-muted">#{i + 1}</td>
                <td>
                  <p className="flex items-center gap-1.5 font-semibold">{r.name}{r.verified && <BadgeCheck size={15} className="text-muted" />}</p>
                  <p className="text-xs text-muted">{r.cuisines.join(' · ')}</p>
                </td>
                <td><PriorityInput value={r.priority} onSave={(n) => change(r, n, r.featured)} /></td>
                <td><Toggle checked={r.featured} onChange={(v) => change(r, r.priority, v)} label={`Feature ${r.name}`} disabled={savingId === r.id} /></td>
                <td className="text-right">
                  <Button size="sm" variant="secondary" disabled={i === 0 || savingId === r.id} onClick={() => moveToTop(r)}>
                    <ArrowUp size={14} /> Move to top
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function OfferModeration() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listOffers);
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorBox message={error} onRetry={() => reload()} />;
  const offers = data ?? [];

  async function change(o: Offer, fields: { priority?: number; is_active?: boolean }) {
    try {
      await updateOffer(o.id, fields);
      toast.success('Offer updated.');
      await reload(true);
    } catch (e) {
      toast.error(errorText(e));
    }
  }

  if (offers.length === 0) return <Card><EmptyState icon={<Tag size={22} />} title="No offers yet" message="Offers created by restaurants appear here so you can order or hide them." /></Card>;

  return (
    <Card>
      <div className="border-b border-line px-5 py-4 text-sm text-muted">
        Offers with a higher priority number appear first on a restaurant's page. Turn <b>Visible</b> off to hide an offer from customers without deleting it.
      </div>
      <div className="tbl-scroll">
        <table className="tbl">
          <thead><tr><th>Offer</th><th>Restaurant</th><th>Code</th><th>Priority</th><th>Visible</th></tr></thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o.id}>
                <td className="max-w-[260px]"><p className="truncate font-semibold">{o.title}</p><p className="truncate text-xs text-muted">{o.expires_in}</p></td>
                <td>
                  {o.restaurants?.name ?? 'All restaurants'}
                  {o.restaurants && o.restaurants.platform_status !== 'active' && <span className="ml-2 inline-block align-middle"><PlatformBadge status={o.restaurants.platform_status} /></span>}
                </td>
                <td>{o.code ? <Badge>{o.code}</Badge> : <span className="text-muted">—</span>}</td>
                <td><PriorityInput value={o.priority} onSave={(n) => change(o, { priority: n })} /></td>
                <td><Toggle checked={o.is_active} onChange={(v) => change(o, { is_active: v })} label={`Show ${o.title}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function PromotionsPage() {
  const [tab, setTab] = useState<'restaurants' | 'offers'>('restaurants');
  return (
    <>
      <PageHeader title="Priority & offers" subtitle="Decide which restaurants and offers customers see first." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'restaurants', label: 'Restaurant order' },
          { id: 'offers', label: 'Offers' },
        ]}
      />
      <div className="mt-6">{tab === 'restaurants' ? <RestaurantPlacement /> : <OfferModeration />}</div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted"><Sparkles size={13} /> Changes reach the customer app the next time it loads or when a customer returns to it.</p>
    </>
  );
}
