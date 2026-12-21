'use client';

import React, { useState } from 'react';
import { Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { setPlatformStatus } from '@/lib/api';
import { errorText } from '@/lib/format';
import type { PlatformStatus } from '@/lib/types';
import { Button, ConfirmDialog, useToast } from '@/components/ui';
import { useAuth } from '@/components/auth';

type Kind = 'approve' | 'reject' | 'pause' | 'continue' | 'cancel' | 'reinstate';

const KINDS: Record<
  Kind,
  { to: PlatformStatus; title: (n: string) => string; message: (n: string) => string; confirm: string; variant: 'success' | 'danger' | 'warn' | 'primary'; reason?: string; required?: boolean; done: string }
> = {
  approve: {
    to: 'active',
    title: (n) => `Approve ${n}?`,
    message: () => 'The restaurant goes live straight away: customers can see it and place orders.',
    confirm: 'Approve & go live',
    variant: 'success',
    done: 'Restaurant approved and live.',
  },
  reject: {
    to: 'cancelled',
    title: (n) => `Reject ${n}?`,
    message: () => 'The restaurant will not be listed. The owner will see your reason in their app.',
    confirm: 'Reject',
    variant: 'danger',
    reason: 'Reason for the owner',
    required: true,
    done: 'Restaurant rejected.',
  },
  pause: {
    to: 'paused',
    title: (n) => `Pause ${n}?`,
    message: () =>
      'It disappears from the customer app straight away and cannot receive orders. Existing orders are not affected. You can continue it at any time.',
    confirm: 'Pause restaurant',
    variant: 'warn',
    reason: 'Reason (the owner will see this)',
    required: true,
    done: 'Restaurant paused.',
  },
  continue: {
    to: 'active',
    title: (n) => `Continue ${n}?`,
    message: () => 'It becomes visible to customers again and can receive orders.',
    confirm: 'Continue restaurant',
    variant: 'success',
    done: 'Restaurant is live again.',
  },
  cancel: {
    to: 'cancelled',
    title: (n) => `Cancel ${n}?`,
    message: () =>
      'This removes the restaurant from the platform: customers will not see it and it cannot receive orders. You can reinstate it later if needed.',
    confirm: 'Cancel restaurant',
    variant: 'danger',
    reason: 'Reason (the owner will see this)',
    required: true,
    done: 'Restaurant cancelled.',
  },
  reinstate: {
    to: 'active',
    title: (n) => `Reinstate ${n}?`,
    message: () => 'The restaurant goes live again straight away.',
    confirm: 'Reinstate',
    variant: 'success',
    done: 'Restaurant reinstated and live.',
  },
};

interface Target {
  id: string;
  name: string;
  platform_status: PlatformStatus;
}

/** The right buttons for the restaurant's current state, plus the confirmation pop-up. */
export default function RestaurantActions({
  restaurant,
  onDone,
  size = 'sm',
}: {
  restaurant: Target;
  onDone: () => void;
  size?: 'sm' | 'md';
}) {
  const [kind, setKind] = useState<Kind | null>(null);
  const toast = useToast();
  const { refreshPending } = useAuth();
  const cfg = kind ? KINDS[kind] : null;

  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const btn = (k: Kind, label: string, variant: 'success' | 'danger' | 'warn' | 'secondary' | 'ghost', icon: React.ReactNode) => (
    <Button
      key={k}
      size={size}
      variant={variant}
      onClick={(e) => {
        stop(e);
        setKind(k);
      }}
    >
      {icon}
      {label}
    </Button>
  );

  const s = restaurant.platform_status;
  const buttons =
    s === 'pending'
      ? [btn('approve', 'Approve', 'success', <Check size={14} />), btn('reject', 'Reject', 'secondary', <X size={14} />)]
      : s === 'active'
        ? [btn('pause', 'Pause', 'warn', <Pause size={14} />), btn('cancel', 'Cancel', 'secondary', <X size={14} />)]
        : s === 'paused'
          ? [btn('continue', 'Continue', 'success', <Play size={14} />), btn('cancel', 'Cancel', 'secondary', <X size={14} />)]
          : [btn('reinstate', 'Reinstate', 'secondary', <RotateCcw size={14} />)];

  return (
    <div className="flex flex-wrap items-center gap-2" onClick={stop}>
      {buttons}
      <ConfirmDialog
        open={kind !== null}
        title={cfg ? cfg.title(restaurant.name) : ''}
        message={cfg ? cfg.message(restaurant.name) : ''}
        confirmLabel={cfg?.confirm ?? ''}
        variant={cfg?.variant}
        reasonLabel={cfg?.reason ?? 'Note for the owner'}
        reasonRequired={cfg?.required}
        onClose={() => setKind(null)}
        onConfirm={async (reason) => {
          if (!cfg) return;
          try {
            await setPlatformStatus(restaurant.id, cfg.to, reason);
            toast.success(cfg.done);
            setKind(null);
            await refreshPending();
            onDone();
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      />
    </div>
  );
}
