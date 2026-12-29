'use client';

import React, { useMemo, useState } from 'react';
import { Download, Receipt } from 'lucide-react';
import { listRestaurantNames, listSalesReportOrders } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { money } from '@/lib/format';
import { Button, Card, EmptyState, ErrorBox, Input, PageHeader, Select, Spinner } from '@/components/ui';

function localDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function SalesReportsPage() {
  const today = new Date();
  const [fromDate, setFromDate] = useState(localDateInput(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(localDateInput(today));
  const [restaurantId, setRestaurantId] = useState('');
  const restaurants = useAsync(listRestaurantNames);
  const report = useAsync(
    () => listSalesReportOrders(fromDate, toDate, restaurantId || undefined),
    [fromDate, toDate, restaurantId]
  );

  const rows = useMemo(() => {
    const byRestaurant = new Map<string, { id: string; name: string; orders: number; sales: number }>();
    for (const order of report.data ?? []) {
      const row = byRestaurant.get(order.restaurant_id) ?? {
        id: order.restaurant_id,
        name: order.restaurants?.name ?? 'Unknown restaurant',
        orders: 0,
        sales: 0,
      };
      row.orders += 1;
      row.sales += order.total;
      byRestaurant.set(order.restaurant_id, row);
    }
    return [...byRestaurant.values()].sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name));
  }, [report.data]);
  const totalOrders = rows.reduce((total, row) => total + row.orders, 0);
  const totalSales = rows.reduce((total, row) => total + row.sales, 0);
  const invalidRange = fromDate > toDate;

  function downloadCsv() {
    const header = ['Restaurant', 'From date', 'To date', 'Delivered orders', 'Sales (Rs)', 'Average order value (Rs)'];
    const body = rows.map((row) => [
      csvCell(row.name),
      csvCell(fromDate),
      csvCell(toDate),
      String(row.orders),
      row.sales.toFixed(2),
      (row.sales / row.orders).toFixed(2),
    ].join(','));
    const csv = [header.map(csvCell).join(','), ...body].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report_${fromDate}_${toDate}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <>
      <PageHeader
        title="Sales reports"
        subtitle="Delivered order sales by restaurant and placed date."
        actions={
          <Button variant="secondary" onClick={downloadCsv} disabled={rows.length === 0 || report.loading || invalidRange}>
            <Download size={16} /> Download CSV
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">From date</span>
            <Input type="date" required value={fromDate} max={toDate} onChange={(event) => { if (event.target.value) setFromDate(event.target.value); }} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">To date</span>
            <Input type="date" required value={toDate} min={fromDate} onChange={(event) => { if (event.target.value) setToDate(event.target.value); }} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">Restaurant</span>
            <Select value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)} aria-label="Restaurant">
              <option value="">All restaurants</option>
              {(restaurants.data ?? []).map((restaurant) => (
                <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
              ))}
            </Select>
          </label>
        </div>
        {invalidRange && <p className="mt-3 text-sm font-medium text-danger">The start date must be on or before the end date.</p>}
      </Card>

      {report.error ? (
        <ErrorBox message={report.error} onRetry={() => report.reload()} />
      ) : report.loading ? (
        <Spinner label="Loading sales report…" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Delivered orders</p>
              <p className="mt-2 text-3xl font-extrabold">{totalOrders.toLocaleString()}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Sales</p>
              <p className="mt-2 text-3xl font-extrabold">{money(totalSales)}</p>
            </Card>
          </div>

          <Card>
            {rows.length === 0 ? (
              <EmptyState icon={<Receipt size={22} />} title="No delivered sales found" message="Try a different date range or restaurant." />
            ) : (
              <div className="tbl-scroll">
                <table className="tbl">
                  <thead>
                    <tr><th>Restaurant</th><th className="text-right">Delivered orders</th><th className="text-right">Sales</th><th className="text-right">Average order</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className="font-semibold">{row.name}</td>
                        <td className="text-right">{row.orders.toLocaleString()}</td>
                        <td className="text-right font-semibold">{money(row.sales)}</td>
                        <td className="text-right">{money(row.sales / row.orders)}</td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-line font-extrabold">
                      <td>Total</td>
                      <td className="text-right">{totalOrders.toLocaleString()}</td>
                      <td className="text-right">{money(totalSales)}</td>
                      <td className="text-right">{money(totalOrders ? totalSales / totalOrders : 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
