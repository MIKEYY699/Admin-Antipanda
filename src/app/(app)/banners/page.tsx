'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Bike, Gift, Pencil, Plus, Star, Tag, Trash2, Utensils, Zap } from 'lucide-react';
import { deleteBanner, listBanners, saveBanner, uploadBannerImage, type Banner, type BannerFields } from '@/lib/banners';
import { useAsync } from '@/lib/hooks';
import { errorText } from '@/lib/format';
import { Button, Card, ConfirmDialog, EmptyState, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, Toggle, useToast } from '@/components/ui';

// These names must match the ones in the Flutter app (home_hero_carousel.dart).
const ICONS = {
  delivery: { label: 'Delivery bike', Icon: Bike },
  offer: { label: 'Price tag', Icon: Tag },
  bolt: { label: 'Lightning', Icon: Zap },
  food: { label: 'Food', Icon: Utensils },
  gift: { label: 'Gift', Icon: Gift },
  star: { label: 'Star', Icon: Star },
};
const THEMES: Record<string, { label: string; from: string; to: string }> = {
  orange: { label: 'Orange', from: '#C8421B', to: '#E26A32' },
  green: { label: 'Green', from: '#3F5B3A', to: '#56744F' },
  brown: { label: 'Dark brown', from: '#2A1F1A', to: '#5A4136' },
  red: { label: 'Red', from: '#9F1D20', to: '#D0453B' },
  blue: { label: 'Blue', from: '#1F3F73', to: '#3B68A8' },
};

const EMPTY: BannerFields = { tag: '', title: '', subtitle: '', icon: 'delivery', theme: 'orange', image_url: null, is_active: true, sort_order: 0 };

function Preview({ card }: { card: BannerFields }) {
  const theme = THEMES[card.theme] ?? THEMES.orange;
  const Icon = (ICONS[card.icon as keyof typeof ICONS] ?? ICONS.delivery).Icon;
  const background = card.image_url
    ? `linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)), url(${JSON.stringify(card.image_url)}) center / cover`
    : `linear-gradient(135deg, ${theme.from}, ${theme.to})`;
  return (
    <div className="flex h-40 w-full max-w-sm items-center gap-3 rounded-3xl p-5 text-white" style={{ background }}>
      <div className="min-w-0 flex-1">
        {card.tag && <span className="rounded-full bg-white/20 px-2 py-1 text-[10px] font-extrabold tracking-wider">{card.tag}</span>}
        <p className="mt-2 line-clamp-2 whitespace-pre-line break-words text-xl font-extrabold leading-tight">{card.title || 'Your title'}</p>
        <p className="mt-1.5 truncate text-xs text-white/80">{card.subtitle}</p>
      </div>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/20">
        <Icon size={26} />
      </span>
    </div>
  );
}

export default function BannersPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listBanners);
  const [editing, setEditing] = useState<{ id?: string; fields: BannerFields } | null>(null);
  const [removing, setRemoving] = useState<Banner | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const cards = data ?? [];

  async function run(action: () => Promise<void>, message: string): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      return true;
    } catch (e) {
      toast.error(errorText(e));
      return false;
    } finally {
      await reload(true);
      setBusy(false);
    }
  }

  function move(index: number, step: -1 | 1) {
    const next = [...cards];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    run(async () => {
      for (let i = 0; i < next.length; i++) await saveBanner({ sort_order: i }, next[i].id);
    }, 'Order saved.');
  }

  async function submit() {
    if (!editing) return;
    const f = editing.fields;
    const image = (f.image_url ?? '').trim();
    if (!f.title.trim()) return toast.error('Please write a title.');
    if (image && !image.startsWith('https://')) return toast.error('The picture link must start with https://');
    const fields = { ...f, tag: f.tag.trim(), title: f.title.trim(), subtitle: f.subtitle.trim(), image_url: image || null };
    if (await run(() => saveBanner(fields, editing.id), 'Card saved.')) setEditing(null);
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadBannerImage(file);
      set({ image_url: url });
      toast.success('Picture uploaded. Press Save to keep it.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  const set = (patch: Partial<BannerFields>) => setEditing((c) => (c ? { ...c, fields: { ...c.fields, ...patch } } : c));
  const nextOrder = cards.reduce((max, c) => Math.max(max, c.sort_order + 1), 0);

  return (
    <>
      <PageHeader
        title="Home cards"
        subtitle="The moving cards at the top of the customer app."
        actions={<Button onClick={() => setEditing({ fields: { ...EMPTY, sort_order: nextOrder } })}><Plus size={15} /> Add card</Button>}
      />

      {loading && !data ? <Spinner /> : error && !data ? <ErrorBox message={error} onRetry={() => reload()} /> : cards.length === 0 ? (
        <Card><EmptyState title="No cards yet" message="The app shows a simple welcome card until you add one." /></Card>
      ) : (
        <div className="space-y-4">
          {cards.map((card, i) => (
            <Card key={card.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
              <div className={`flex-1 ${card.is_active ? '' : 'opacity-40'}`}><Preview card={card} /></div>
              <div className="flex flex-wrap items-center gap-2">
                <Toggle checked={card.is_active} disabled={busy} label={`Show ${card.title}`}
                  onChange={(v) => run(() => saveBanner({ is_active: v }, card.id), v ? 'Card is now visible.' : 'Card hidden.')} />
                <Button size="sm" variant="secondary" aria-label="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></Button>
                <Button size="sm" variant="secondary" aria-label="Move down" disabled={busy || i === cards.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => { const { id, ...fields } = card; setEditing({ id, fields }); }}><Pencil size={14} /> Edit</Button>
                <Button size="sm" variant="ghost" aria-label="Delete" disabled={busy} onClick={() => setRemoving(card)}><Trash2 size={14} /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit card' : 'Add card'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy || uploading} onClick={submit}>Save</Button></>}
      >
        {editing && (
          <div className="space-y-4">
            <Preview card={editing.fields} />
            <Field label="Small label" hint="Up to 20 letters, for example LIMITED TIME">
              <Input maxLength={20} value={editing.fields.tag} onChange={(e) => set({ tag: e.target.value })} />
            </Field>
            <Field label="Title" hint="Up to 40 letters. Press Enter for a second line.">
              <Textarea maxLength={40} value={editing.fields.title} onChange={(e) => set({ title: e.target.value })} />
            </Field>
            <Field label="Small text" hint="Up to 45 letters">
              <Input maxLength={45} value={editing.fields.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
            </Field>
            <Field label="Icon">
              <Select value={editing.fields.icon} onChange={(e) => set({ icon: e.target.value })}>
                {Object.entries(ICONS).map(([key, v]) => <option key={key} value={key}>{v.label}</option>)}
              </Select>
            </Field>
            <Field label="Colour">
              <Select value={editing.fields.theme} onChange={(e) => set({ theme: e.target.value })}>
                {Object.entries(THEMES).map(([key, v]) => <option key={key} value={key}>{v.label}</option>)}
              </Select>
            </Field>
            <Field label="Upload a picture (optional)" hint={uploading ? 'Uploading…' : 'JPG, PNG or WEBP, up to 2 MB. A wide picture looks best.'}>
              <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={upload} />
            </Field>
            <Field label="Or paste a picture link" hint="A direct https:// link to a wide picture. It replaces the colour.">
              <Input value={editing.fields.image_url ?? ''} onChange={(e) => set({ image_url: e.target.value })} />
            </Field>
            {editing.fields.image_url && (
              <Button size="sm" variant="secondary" onClick={() => set({ image_url: null })}>Remove picture</Button>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Delete this card?"
        message="It will be removed from the customer app."
        confirmLabel="Delete"
        variant="danger"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await run(() => deleteBanner(removing.id), 'Card deleted.');
          setRemoving(null);
        }}
      />
    </>
  );
}
