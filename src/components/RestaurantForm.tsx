'use client';

import React, { useRef, useState } from 'react';
import { createRestaurant, updateRestaurant, type RestaurantChanges, type RestaurantFields } from '@/lib/api';
import { errorText, mapsLink, parsePlace, placeText, to12h, to24h } from '@/lib/format';
import type { Restaurant } from '@/lib/types';
import { Button, Card, Field, Input, Select, Toggle, cn, useToast } from '@/components/ui';

const CUISINES = ['BBQ & Grill', 'Desi', 'Biryani', 'Burgers', 'Pizza', 'Italian', 'Chinese', 'Fast Food', 'Desserts', 'Breakfast', 'Drinks'];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-b border-line px-5 py-5 last:border-b-0 md:grid-cols-[200px_1fr]">
      <div>
        <h3 className="font-extrabold">{title}</h3>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export default function RestaurantForm({
  mode,
  restaurant,
  ownerEmail,
  onSaved,
}: {
  mode: 'create' | 'edit';
  restaurant?: Restaurant;
  ownerEmail?: string | null;
  onSaved: (id: string) => void;
}) {
  const toast = useToast();
  const r = restaurant;
  const [name, setName] = useState(r?.name ?? '');
  const [slug, setSlug] = useState(r?.slug ?? '');
  const [cuisines, setCuisines] = useState<string[]>(r?.cuisines ?? []);
  const [place, setPlace] = useState(placeText(r?.lat, r?.lng));
  const spot = parsePlace(place);
  const [fee, setFee] = useState(String(r?.delivery_fee ?? 99));
  const [minOrder, setMinOrder] = useState(String(r?.min_order ?? 500));
  const [etaMin, setEtaMin] = useState(String(r?.eta_min ?? 25));
  const [etaMax, setEtaMax] = useState(String(r?.eta_max ?? 40));
  const [tier, setTier] = useState(String(r?.price_tier ?? 2));
  const [image, setImage] = useState(r?.image ?? '');
  const [offer, setOffer] = useState(r?.offer ?? '');
  const [opens, setOpens] = useState(to24h(r?.opens_at));
  const [closes, setCloses] = useState(to24h(r?.closes_at));
  const [operating, setOperating] = useState<'open' | 'busy' | 'closed'>(r?.status ?? 'open');
  const [owner, setOwner] = useState(ownerEmail ?? '');
  const [verified, setVerified] = useState(r?.verified ?? false);
  const [priority, setPriority] = useState(String(r?.priority ?? 0));
  const [featured, setFeatured] = useState(r?.featured ?? false);
  const [goLive, setGoLive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  // Every setting as the form currently shows it.
  const current = (): Required<RestaurantChanges> => ({
    name: name.trim(),
    cuisines,
    lat: spot?.lat ?? null,
    lng: spot?.lng ?? null,
    delivery_fee: num(fee),
    min_order: num(minOrder),
    eta_min: num(etaMin),
    eta_max: num(etaMax),
    price_tier: parseInt(tier, 10),
    image: image.trim(),
    offer: offer.trim() || null,
    closes_at: to12h(closes),
    opens_at: opens ? to12h(opens) : null,
    status: operating,
    verified,
    priority: num(priority),
    featured,
    ownerEmail: owner.trim().toLowerCase(),
  });

  const num = (t: string) => (/^\d+$/.test(t.trim()) ? parseInt(t.trim(), 10) : NaN);

  // What the form showed when it opened (or was last saved). Saving compares against this,
  // so changes the owner makes in the meantime are never overwritten.
  const saved = useRef<Required<RestaurantChanges> | null>(null);
  if (saved.current === null) saved.current = current();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problems: string[] = [];
    if (name.trim().length < 2) problems.push('Enter the restaurant name.');
    if (cuisines.length === 0) problems.push('Choose at least one cuisine.');
    // Restaurants from before the map may still be without a place.
    if (!spot && (place.trim() || mode === 'create' || r?.lat != null)) problems.push('Enter the location as two numbers, e.g. 32.1340, 74.0145.');
    if (image.trim() && !/^https?:\/\/.+/i.test(image.trim())) problems.push('Photo link must start with http:// or https://.');
    if (owner.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.trim())) problems.push('Enter a valid owner email or leave it empty.');
    for (const [label, v] of [['Delivery fee', fee], ['Minimum order', minOrder], ['Fastest delivery time', etaMin], ['Slowest delivery time', etaMax]] as const) {
      if (Number.isNaN(num(v))) problems.push(`${label} must be a number.`);
    }
    if (!Number.isNaN(num(etaMin)) && !Number.isNaN(num(etaMax)) && num(etaMax) < num(etaMin)) problems.push('Slowest delivery time must be bigger than the fastest.');
    if (!closes) problems.push('Choose the closing time.');
    const p = num(priority);
    if (Number.isNaN(p) || p > 1000) problems.push('Priority must be a number from 0 to 1000.');
    setErrors(problems);
    if (problems.length) return;

    const next = current();

    setBusy(true);
    try {
      if (mode === 'create') {
        const { ownerEmail: _owner, verified: _verified, priority: _priority, featured: _featured, ...rest } = next;
        const fields: RestaurantFields = { ...rest, slug: slug.trim() || undefined };
        const id = await createRestaurant(fields, { verified, priority: p, featured, ownerEmail: owner || null, goLive });
        toast.success(goLive ? 'Restaurant registered and live.' : 'Restaurant registered and waiting for approval.');
        onSaved(id);
      } else if (r) {
        const before = saved.current;
        const changes = Object.fromEntries(
          Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before?.[key as keyof RestaurantChanges]))
        ) as RestaurantChanges;
        if (Object.keys(changes).length === 0) {
          toast.success('Nothing to save: no settings were changed.');
          return;
        }
        await updateRestaurant(r.id, changes);
        saved.current = next;
        toast.success('Changes saved.');
        onSaved(r.id);
      }
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <Card>
        <Section title="Basics" hint="What customers see first.">
          <Field label="Restaurant name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Haveli Karahi Point" />
          </Field>
          {mode === 'create' && (
            <Field label="Web address (optional)" hint="Used in links, e.g. haveli-karahi-point. Leave empty to create it from the name.">
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="haveli-karahi-point" />
            </Field>
          )}
          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">Cuisines</span>
            <div className="flex flex-wrap gap-2">
              {CUISINES.map((c) => {
                const on = cuisines.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCuisines(on ? cuisines.filter((x) => x !== c) : [...cuisines, c])}
                    className={cn('rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors', on ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-white text-muted hover:text-ink')}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="Photo link (optional)" hint="A web address of a picture, starting with https://">
            <Input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
          </Field>
          {image.trim().startsWith('http') && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.trim()} alt="Preview" className="h-36 w-full max-w-sm rounded-xl border border-line object-cover" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
          )}
          <Field label="Headline offer (optional)" hint="One short line shown on the restaurant card.">
            <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Free dessert on orders above Rs 2000" />
          </Field>
        </Section>

        <Section title="Delivery" hint="Prices are in Pakistani rupees.">
          <Field label="Location" hint="In Google Maps, right-click the restaurant and click the two numbers to copy them. It must be inside the delivery area.">
            <Input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="32.1340, 74.0145" />
          </Field>
          {spot && <a href={mapsLink(spot.lat, spot.lng)} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-brand hover:underline">Check it on the map</a>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Delivery fee (Rs)"><Input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
            <Field label="Minimum order (Rs)"><Input inputMode="numeric" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} /></Field>
            <Field label="Fastest delivery (minutes)"><Input inputMode="numeric" value={etaMin} onChange={(e) => setEtaMin(e.target.value)} /></Field>
            <Field label="Slowest delivery (minutes)"><Input inputMode="numeric" value={etaMax} onChange={(e) => setEtaMax(e.target.value)} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Opens (optional)"><Input type="time" value={opens} onChange={(e) => setOpens(e.target.value)} /></Field>
            <Field label="Closes"><Input type="time" value={closes} onChange={(e) => setCloses(e.target.value)} /></Field>
            <Field label="Price level">
              <Select value={tier} onChange={(e) => setTier(e.target.value)}>
                <option value="1">Rs (budget)</option>
                <option value="2">Rs Rs (mid-range)</option>
                <option value="3">Rs Rs Rs (premium)</option>
              </Select>
            </Field>
          </div>
          <Field label="Open / busy / closed switch" hint="The owner can also change this from the owner app.">
            <Select value={operating} onChange={(e) => setOperating(e.target.value as 'open' | 'busy' | 'closed')}>
              <option value="open">Open</option>
              <option value="busy">Busy</option>
              <option value="closed">Closed</option>
            </Select>
          </Field>
        </Section>

        <Section title="Owner & placement" hint="Admin-only settings. Restaurant owners cannot change these.">
          <Field label="Owner's email" hint="The owner signs in to the owner app with this account. They must have created an account first. Leave empty if there is no owner yet.">
            <Input type="email" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="owner@example.com" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority (0 – 1000)" hint="Higher numbers appear earlier in the customer app.">
              <Input inputMode="numeric" value={priority} onChange={(e) => setPriority(e.target.value)} />
            </Field>
            <div className="space-y-3 pt-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">Verified badge</span>
                <Toggle checked={verified} onChange={setVerified} label="Verified" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">Featured</span>
                <Toggle checked={featured} onChange={setFeatured} label="Mark restaurant as featured" />
              </div>
              <p className="-mt-1 text-xs text-muted">Adds a featured indicator in restaurant lists.</p>
            </div>
          </div>
          {mode === 'create' && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-4">
              <div>
                <p className="text-sm font-bold">Go live immediately</p>
                <p className="text-xs text-muted">Turn off to keep it hidden until you approve it from the restaurants list.</p>
              </div>
              <Toggle checked={goLive} onChange={setGoLive} label="Go live immediately" />
            </div>
          )}
        </Section>

        {errors.length > 0 && (
          <div className="mx-5 mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">
            <p className="mb-1 font-bold">Please fix:</p>
            <ul className="list-disc pl-5">{errors.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-line bg-canvas/60 px-5 py-4">
          <Button type="submit" loading={busy}>{mode === 'create' ? 'Register restaurant' : 'Save changes'}</Button>
        </div>
      </Card>
    </form>
  );
}
