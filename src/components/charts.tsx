'use client';

import React from 'react';
import { compact, money } from '@/lib/format';

/** Revenue bars for the last days, with the number of orders written under each bar. */
export function RevenueChart({ data }: { data: { day: string; orders: number; revenue: number }[] }) {
  const W = 720;
  const H = 230;
  const pad = { top: 16, right: 12, bottom: 44, left: 44 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const niceMax = Math.ceil(max / 1000) * 1000 || 1000;
  const step = innerW / Math.max(1, data.length);
  const barW = Math.min(34, step * 0.6);
  const ticks = [0, 0.5, 1].map((t) => Math.round(niceMax * t));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Revenue and orders for the last 14 days">
      {ticks.map((t) => {
        const y = pad.top + innerH - (t / niceMax) * innerH;
        return (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} stroke="#E8E1D9" strokeDasharray={t === 0 ? undefined : '3 4'} />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#7A6F68">
              {compact(t)}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const h = (d.revenue / niceMax) * innerH;
        const x = pad.left + i * step + (step - barW) / 2;
        const y = pad.top + innerH - h;
        const date = new Date(d.day + 'T00:00:00');
        const isToday = i === data.length - 1;
        return (
          <g key={d.day}>
            <title>{`${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${money(d.revenue)} from ${d.orders} orders`}</title>
            <rect x={x} y={d.revenue > 0 ? y : pad.top + innerH - 2} width={barW} height={d.revenue > 0 ? h : 2} rx={4} fill={isToday ? '#C8421B' : '#E9B7A6'} />
            <text x={x + barW / 2} y={H - 24} textAnchor="middle" fontSize="11" fill="#1F1A17" fontWeight="600">
              {d.orders}
            </text>
            <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#7A6F68">
              {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).replace(' ', '\u00a0')}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A simple horizontal bar used for breakdowns. */
export function BreakdownBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-muted">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-black/5">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
