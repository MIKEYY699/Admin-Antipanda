'use client';

import React, { useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { addAdmin, listAdmins, removeAdmin } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { dateOnly, errorText } from '@/lib/format';
import type { AdminUser } from '@/lib/types';
import { Badge, Button, Card, ConfirmDialog, ErrorBox, Field, Input, PageHeader, Spinner, useToast } from '@/components/ui';
import { useAuth } from '@/components/auth';

export default function TeamPage() {
  const toast = useToast();
  const { email: myEmail } = useAuth();
  const { data, loading, error, reload } = useAsync(listAdmins);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<AdminUser | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      await addAdmin(email);
      toast.success(`${email.trim()} is now an administrator.`);
      setEmail('');
      await reload(true);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Team" subtitle="People who can sign in to this admin panel." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          {loading && !data ? (
            <Spinner />
          ) : error && !data ? (
            <div className="p-6"><ErrorBox message={error} onRetry={() => reload()} /></div>
          ) : (
            <div className="tbl-scroll">
              <table className="tbl">
                <thead><tr><th>Administrator</th><th>Added</th><th className="text-right"> </th></tr></thead>
                <tbody>
                  {(data ?? []).map((a) => (
                    <tr key={a.user_id}>
                      <td className="font-semibold">{a.email} {a.email.toLowerCase() === myEmail.toLowerCase() && <Badge className="ml-2">You</Badge>}</td>
                      <td className="text-muted">{dateOnly(a.created_at)}</td>
                      <td className="text-right">
                        {a.email.toLowerCase() !== myEmail.toLowerCase() && (
                          <Button size="sm" variant="ghost" onClick={() => setRemoving(a)}><Trash2 size={14} /> Remove</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="h-fit p-5">
          <h2 className="mb-1 flex items-center gap-2 font-extrabold"><UserPlus size={18} className="text-brand" /> Add an administrator</h2>
          <p className="mb-4 text-xs text-muted">They need an account first (for example, created in the owner app or in Supabase). Admins can do everything in this panel.</p>
          <form onSubmit={add} className="space-y-3">
            <Field label="Their email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></Field>
            <Button type="submit" loading={busy} className="w-full">Make administrator</Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={removing !== null}
        title="Remove administrator?"
        message={removing ? `${removing.email} will no longer be able to use this panel.` : ''}
        confirmLabel="Remove"
        variant="danger"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            await removeAdmin(removing.user_id);
            toast.success('Administrator removed.');
            setRemoving(null);
            reload(true);
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      />
    </>
  );
}
