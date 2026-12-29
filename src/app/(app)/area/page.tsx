'use client';

import React, { useEffect, useState } from 'react';
import { getServiceArea, saveServiceArea } from '@/lib/api';
import { errorText, mapsLink, parsePlace, placeText } from '@/lib/format';
import { useAsync } from '@/lib/hooks';
import { Button, Card, ErrorBox, Field, Input, PageHeader, Spinner, useToast } from '@/components/ui';

export default function AreaPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(getServiceArea);
  const [name, setName] = useState('');
  const [centre, setCentre] = useState('');
  const [km, setKm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.name);
    setCentre(placeText(data.lat, data.lng));
    setKm(String(data.radius_m / 1000));
  }, [data]);

  const spot = parsePlace(centre);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const metres = Math.round(Number(km) * 1000);
    if (name.trim().length < 2) return toast.error('Enter the name of the town.');
    if (!spot) return toast.error('Enter the centre as two numbers, e.g. 32.1340, 74.0145.');
    if (!(metres >= 500 && metres <= 50000)) return toast.error('The distance must be between 0.5 and 50 km.');
    setBusy(true);
    try {
      await saveServiceArea({ name: name.trim(), ...spot, radius_m: metres });
      toast.success('Delivery area saved.');
      await reload(true);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Delivery area" subtitle="DirectBite works in one town. Restaurants and customer addresses outside it are refused." />
      {loading && !data ? (
        <Spinner />
      ) : error && !data ? (
        <ErrorBox message={error} onRetry={() => reload()} />
      ) : (
        <Card className="max-w-xl p-5">
          <form onSubmit={save} className="space-y-4">
            <Field label="Town" hint="Shown to customers and restaurant owners.">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Centre of the town" hint="In Google Maps, right-click the place and click the two numbers to copy them.">
              <Input value={centre} onChange={(e) => setCentre(e.target.value)} placeholder="32.1340, 74.0145" />
            </Field>
            {spot && <a href={mapsLink(spot.lat, spot.lng)} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-brand hover:underline">Check it on the map</a>}
            <Field label="Distance from the centre (km)" hint="Everything within this distance counts as inside. Existing restaurants and orders are kept if you make it smaller.">
              <Input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="3" />
            </Field>
            <Button type="submit" loading={busy}>Save delivery area</Button>
          </form>
        </Card>
      )}
    </>
  );
}
