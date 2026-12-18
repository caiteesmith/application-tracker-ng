import { Profile } from './models';

/** "Caitee Smith", falling back to the email's name part. */
export function displayName(p: Pick<Profile, 'first_name' | 'last_name'> | null, email?: string | null): string {
  const full = [p?.first_name, p?.last_name].map((s) => (s ?? '').trim()).filter(Boolean).join(' ');
  if (full) return full;
  return (email ?? '').split('@')[0] || 'You';
}

/** "CS" from first and last name; one letter if only one name; two letters of the email otherwise. */
export function initials(p: Pick<Profile, 'first_name' | 'last_name'> | null, email?: string | null): string {
  const f = (p?.first_name ?? '').trim();
  const l = (p?.last_name ?? '').trim();
  if (f || l) return ((f[0] ?? '') + (l[0] ?? '')).toUpperCase();
  const local = (email ?? '').split('@')[0].replace(/[^a-z0-9]/gi, '');
  return (local.slice(0, 2) || '?').toUpperCase();
}

/** Google Maps directions link. Opens in the browser or the Maps app; no API key needed. */
export function directionsUrl(origin: string | null | undefined, destination: string | null | undefined): string | null {
  const o = (origin ?? '').trim();
  const d = (destination ?? '').trim();
  if (!o || !d) return null;
  const q = new URLSearchParams({ api: '1', origin: o, destination: d, travelmode: 'driving' });
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/** "45 min, 3 days a week" style summary; null when there's nothing to say. */
export function commuteLabel(minutes: number | null | undefined, days: number | null | undefined): string | null {
  const parts: string[] = [];
  if (minutes) parts.push(`${minutes} min`);
  if (days) parts.push(`${days}d/wk`);
  return parts.length ? parts.join(', ') : null;
}
