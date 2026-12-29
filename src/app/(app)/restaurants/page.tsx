'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Plus, Search, Sparkles, Store } from 'lucide-react';
import { listRestaurants } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { money, timeAgo } from '@/lib/format';
import type { PlatformStatus } from '@/lib/types';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, OperatingBadge, PageHeader, PlatformBadge, Select, Spinner, Tabs } from '@/components/ui';
import RestaurantActions from '@/components/RestaurantActions';

type Filter = 'all' | PlatformStatus;
type ExtraFilter = 'all' | 'verified' | 'featured';

export default function RestaurantsPage() {
  const router = useRouter();
  const { data, loading, error, reload } = useAsync(listRestaurants, [], { live: true });
  const [filter, setFilter] = useState<Filter>('all');
  const [extraFilter, setExtraFilter] = useState<ExtraFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, pending: 0, active: 0, paused: 0, cancelled: 0 };
    for (const r of data ?? []) {
      c.all++;
      c[r.platform_status]++;
    }
    return c;
  }, [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (r) =>
        (filter === 'all' || r.platform_status === filter) &&
        (extraFilter === 'all' || (extraFilter === 'verified' && r.verified) || (extraFilter === 'featured' && r.featured)) &&
        (!q || r.name.toLowerCase().includes(q) || (r.owner_email ?? '').toLowerCase().includes(q) || r.cuisines.join(' ').toLowerCase().includes(q))
    );
  }, [data, filter, extraFilter, query]);

  return (
    <>
      <PageHeader
        title="Restaurants"
        subtitle="Approve, pause, continue or cancel restaurants, and register new ones."
        actions={
          <Link href="/restaurants/new">
            <Button>
              <Plus size={16} /> Register restaurant
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="px-2 pt-1">
          <Tabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'pending', label: 'Pending', count: counts.pending },
              { id: 'active', label: 'Live', count: counts.active },
              { id: 'paused', label: 'Paused', count: counts.paused },
              { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
            ]}
          />
        </div>
        <div className="border-b border-line p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative max-w-sm flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input className="pl-9" placeholder="Search by name, owner email or cuisine" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Select className="sm:w-44" value={extraFilter} onChange={(e) => setExtraFilter(e.target.value as ExtraFilter)} aria-label="Additional restaurant filter">
              <option value="all">All flags</option>
              <option value="verified">Verified</option>
              <option value="featured">Featured</option>
            </Select>
          </div>
        </div>

        {loading && !data ? (
          <Spinner />
        ) : error && !data ? (
          <div className="p-6"><ErrorBox message={error} onRetry={() => reload()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Store size={22} />} title="No restaurants found" message={query ? 'Try a different search.' : 'Nothing in this list yet.'} />
        ) : (
          <div className="tbl-scroll">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Today's switch</th>
                  <th className="text-right">Orders (30d)</th>
                  <th className="text-right">Sales (30d)</th>
                  <th>Last order</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="row-link" onClick={() => router.push(`/restaurants/${r.id}`)}>
                    <td>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {r.image ? <img src={r.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"><Store size={18} /></span>}
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{r.name}</span>
                            {r.verified && <BadgeCheck size={15} className="shrink-0 text-muted" aria-label="Verified" />}
                            {r.featured && <Sparkles size={14} className="shrink-0 text-muted" aria-label="Featured" />}
                          </p>
                          <p className="truncate text-xs text-muted">{r.cuisines.join(' · ') || 'No cuisine set'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[200px] truncate text-muted">{r.owner_email ?? <Badge>No owner</Badge>}</td>
                    <td>
                      <PlatformBadge status={r.platform_status} />
                      {r.status_reason && r.platform_status !== 'active' && <p className="mt-1 max-w-[180px] truncate text-xs text-muted" title={r.status_reason}>{r.status_reason}</p>}
                    </td>
                    <td><OperatingBadge status={r.status} /></td>
                    <td className="text-right">{r.orders_30d}</td>
                    <td className="text-right font-semibold">{money(r.revenue_30d)}</td>
                    <td className="whitespace-nowrap text-muted">{timeAgo(r.last_order_at)}</td>
                    <td className="text-right"><div className="flex justify-end"><RestaurantActions restaurant={r} onDone={() => reload(true)} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
