import React from 'react';
import { CircleDot } from 'lucide-react';
import type { AuditEntry } from '@/lib/types';
import { dateTime } from '@/lib/format';
import { EmptyState } from '@/components/ui';

const STATUS_WORDS: Record<string, string> = { active: 'live', paused: 'paused', cancelled: 'cancelled', pending: 'pending approval' };

/** Turns a log row into a sentence a person can read. */
export function describeAudit(e: AuditEntry): string {
  const d = e.details as Record<string, unknown>;
  const name = e.entity_name ?? 'a restaurant';
  switch (e.action) {
    case 'restaurant.registered':
      return `Registered ${name}${d.platform_status === 'active' ? ' (live)' : ' (pending approval)'}`;
    case 'restaurant.status': {
      const to = String(d.to);
      const verb = to === 'active' ? (d.from === 'pending' ? 'Approved' : d.from === 'cancelled' ? 'Reinstated' : 'Continued') : to === 'paused' ? 'Paused' : to === 'cancelled' ? (d.from === 'pending' ? 'Rejected' : 'Cancelled') : `Set to ${STATUS_WORDS[to] ?? to}`;
      return `${verb} ${name}${d.reason ? ` — “${String(d.reason)}”` : ''}`;
    }
    case 'restaurant.verified':
      return `${d.verified ? 'Verified' : 'Removed the verified badge from'} ${name}`;
    case 'restaurant.priority':
      return `Changed placement of ${name}: priority ${String(d.priority_from)} → ${String(d.priority_to)}${d.featured_from !== d.featured_to ? `, ${d.featured_to ? 'now featured' : 'no longer featured'}` : ''}`;
    case 'restaurant.owner':
      return `Changed the owner of ${name}`;
    case 'offer.updated':
      return `Updated offer “${name}”: ${d.is_active ? 'visible' : 'hidden'}, priority ${String(d.priority_to)}`;
    case 'admin.added':
      return `Added ${name} as an administrator`;
    case 'admin.removed':
      return `Removed ${name} as an administrator`;
    default:
      return `${e.action} ${name}`;
  }
}

export function AuditList({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) return <EmptyState title="No activity yet" message="Admin actions will be recorded here." />;
  return (
    <ul className="divide-y divide-line/70">
      {entries.map((e) => (
        <li key={e.id} className="flex items-start gap-3 px-5 py-3.5">
          <CircleDot size={16} className="mt-1 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{describeAudit(e)}</p>
            <p className="mt-0.5 text-xs text-muted">{e.actor_email ?? 'System'} · {dateTime(e.created_at)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
