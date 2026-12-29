'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Phone, Receipt, Search, MapPin, CreditCard } from 'lucide-react';
import { cancelOrder, listOrders, listRestaurantNames } from '@/lib/api';
import { FAST_REFRESH_MS, useAsync } from '@/lib/hooks';
import { dateTime, errorText, money, timeAgo, mapsLink } from '@/lib/format';
import { optionNames, type Order, type OrderStatus } from '@/lib/types';
import { Button, Card, ConfirmDialog, EmptyState, ErrorBox, Input, Modal, OrderBadge, PageHeader, Select, Spinner, useToast } from '@/components/ui';

type StatusFilter = 'all' | OrderStatus;
const PAGE_SIZE = 50;

function OrdersContent() {
  const params = useSearchParams();
  const toast = useToast();
  const initial = (params.get('status') as StatusFilter | null) ?? 'all';
  const [status, setStatus] = useState<StatusFilter>(initial);
  const [restaurantId, setRestaurantId] = useState('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [opened, setSelected] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState<Order | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const restaurants = useAsync(listRestaurantNames);
  const orders = useAsync(
    () => listOrders({ status, restaurantId: restaurantId || undefined, search: debounced, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }),
    [status, restaurantId, debounced, page],
    { live: true, everyMs: FAST_REFRESH_MS }
  );

  const data = orders.data ?? [];
  const pageData = data.slice(0, PAGE_SIZE);
  const hasNextPage = data.length > PAGE_SIZE;
  // Show the newest version of the open order when the list refreshes.
  const selected = opened && (data.find((o) => o.id === opened.id) ?? opened);

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="Every order across all restaurants. Step in only when something is stuck."
        actions={<Button variant="secondary" onClick={() => orders.reload(true)}>Refresh</Button>}
      />

      <Card>
        <div className="grid gap-3 border-b border-line p-4 md:grid-cols-[1fr_200px_220px]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="Search order number, customer name or phone" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(0); }} aria-label="Status">
            <option value="all">All statuses</option>
            <option value="placed">New (not accepted)</option>
            <option value="confirmed">Accepted</option>
            <option value="preparing">Preparing</option>
            <option value="on_the_way">On the way</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Select value={restaurantId} onChange={(e) => { setRestaurantId(e.target.value); setPage(0); }} aria-label="Restaurant">
            <option value="">All restaurants</option>
            {(restaurants.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </div>

        {orders.error ? (
          <div className="p-6"><ErrorBox message={orders.error} onRetry={() => orders.reload()} /></div>
        ) : orders.loading ? (
          <Spinner />
        ) : pageData.length === 0 ? (
          <EmptyState icon={<Receipt size={22} />} title="No orders found" message="Try a different filter, or wait for customers to order." />
        ) : (
          <div className="tbl-scroll">
            <table className="tbl">
              <thead>
                <tr><th>Order</th><th>Restaurant</th><th>Customer</th><th>Placed</th><th>Payment</th><th>Status</th><th className="text-right">Total</th></tr>
              </thead>
              <tbody>
                {pageData.map((o) => (
                  <tr key={o.id} className="row-link" onClick={() => setSelected(o)}>
                    <td className="font-semibold">#{o.reference}</td>
                    <td>{o.restaurants?.name ?? '—'}</td>
                    <td>{o.customer_name ?? '—'}<span className="block text-xs text-muted">{o.customer_phone ?? ''}</span></td>
                    <td className="whitespace-nowrap text-muted">{dateTime(o.placed_at)}<span className="block text-xs">{timeAgo(o.placed_at)}</span></td>
                    <td className="text-muted">{o.payment_method}</td>
                    <td><OrderBadge status={o.status} /></td>
                    <td className="text-right font-semibold">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pageData.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
            <p className="text-sm text-muted">
              Showing orders {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + pageData.length}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={page === 0 || orders.loading} onClick={() => setPage((current) => current - 1)}>
                Previous
              </Button>
              <span className="text-sm font-semibold">Page {page + 1}</span>
              <Button variant="secondary" size="sm" disabled={!hasNextPage || orders.loading} onClick={() => setPage((current) => current + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `Order #${selected.reference}` : ''}
        width="max-w-xl"
        footer={
          selected && selected.status !== 'delivered' && selected.status !== 'cancelled' ? (
            <Button variant="danger" onClick={() => { setCancelling(selected); }}>Cancel this order</Button>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold">{selected.restaurants?.name}</p>
                <p className="text-muted">{dateTime(selected.placed_at)}</p>
              </div>
              <OrderBadge status={selected.status} />
            </div>
            <div className="space-y-2 rounded-xl bg-canvas p-4">
              <p className="flex items-center gap-2"><Phone size={15} className="text-muted" /> {selected.customer_name ?? 'No name'} · {selected.customer_phone ?? 'No phone'}</p>
              <p className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-muted" /> {selected.delivery_address}</p>
              {selected.delivery_lat != null && selected.delivery_lng != null && (
                <a href={mapsLink(selected.delivery_lat, selected.delivery_lng)} target="_blank" rel="noreferrer" className="ml-[23px] inline-block text-sm font-semibold text-brand hover:underline">Open in Maps</a>
              )}
              <p className="flex items-center gap-2"><CreditCard size={15} className="text-muted" /> {selected.payment_method}{selected.coupon_code ? ` · code ${selected.coupon_code}` : ''}</p>
            </div>
            <ul className="divide-y divide-line/70">
              {selected.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-2">
                  <span>
                    <span className="font-semibold">{i.quantity} × {i.name}</span>
                    {optionNames(i.modifiers).length > 0 && <span className="block text-xs text-muted">{optionNames(i.modifiers).join(' · ')}</span>}
                    {i.instructions && <span className="block text-xs italic text-muted">Note: {i.instructions}</span>}
                  </span>
                  <span className="font-semibold">{money(i.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-line pt-3">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(selected.subtotal)}</dd></div>
              {selected.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>− {money(selected.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{money(selected.delivery_fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Tax & service</dt><dd>{money(selected.tax + selected.service_fee)}</dd></div>
              <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd>{money(selected.total)}</dd></div>
            </dl>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={cancelling !== null}
        title={cancelling ? `Cancel order #${cancelling.reference}?` : ''}
        message="The customer and the restaurant will both see the order as cancelled. This cannot be undone."
        confirmLabel="Cancel order"
        variant="danger"
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          try {
            await cancelOrder(cancelling.id);
            toast.success('Order cancelled.');
            setCancelling(null);
            setSelected(null);
            if (page > 0 && pageData.length === 1) setPage((current) => current - 1);
            else orders.reload(true);
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      />
    </>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrdersContent />
    </Suspense>
  );
}
