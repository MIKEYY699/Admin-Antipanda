export const money = (n: number | null | undefined): string => `Rs ${Math.round(n ?? 0).toLocaleString('en-US')}`;

export const compact = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `${(n / 1000).toFixed(0)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
}

export function dateOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** "11:30 PM" or "Opens 11:30 PM" -> "23:30" (for <input type="time">). */
export function to24h(text: string | null | undefined): string {
  if (!text) return '';
  const m = text.trim().match(/^(?:opens\s+)?(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return '';
  let h = parseInt(m[1], 10);
  const mm = m[2];
  const p = m[3]?.toUpperCase();
  if (p === 'PM' && h < 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${mm}`;
}

/** "23:30" -> "11:30 PM" (the customer app shows this text as-is). */
export function to12h(value: string): string {
  const m = value.match(/^(\d{2}):(\d{2})$/);
  if (!m) return '';
  const h = parseInt(m[1], 10);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function slugify(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'restaurant';
}

export function errorText(e: unknown): string {
  if (e && typeof e === 'object') {
    const err = e as { message?: string; code?: string };
    if (err.code === '42501') return err.message && !/permission denied/i.test(err.message) ? err.message : 'You do not have permission to do that.';
    if (err.code === '23505') return 'That value is already used. Please choose another.';
    if (err.message) return err.message;
  }
  return 'Something went wrong. Please try again.';
}

/** Reads "32.1340, 74.0145", as Google Maps copies it. Null when it is something else. */
export function parsePlace(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const placeText = (lat?: number | null, lng?: number | null) => (lat == null || lng == null ? '' : `${lat}, ${lng}`);

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
