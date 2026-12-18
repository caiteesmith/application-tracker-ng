import {
  Application,
  CLOSED_STATUSES,
  Filters,
  GHOST_AFTER_DAYS,
  GHOSTABLE_STATUSES,
  NO_REPLY_STATUSES,
  STAGE_RANK,
} from './models';

/** Parse a YYYY-MM-DD (or ISO timestamp) string into a local date at midnight. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function startOfToday(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Display-only: open applications older than the cutoff are shown as Ghosted. */
export function applyGhosting(
  apps: Application[],
  today = startOfToday(),
  afterDays = GHOST_AFTER_DAYS,
): Application[] {
  return apps.map((a) => {
    if (!GHOSTABLE_STATUSES.has(a.status)) return a;
    const applied = parseDate(a.applied_date);
    if (applied && daysBetween(applied, today) >= afterDays) {
      return { ...a, status: 'Ghosted', auto_ghosted: true };
    }
    return a;
  });
}

export function filterApplications(apps: Application[], f: Filters): Application[] {
  const q = f.search.trim().toLowerCase();
  return apps.filter((a) => {
    if (!f.statuses.includes(a.status)) return false;
    if (!f.locations.includes(a.location_type ?? 'Unknown')) return false;
    if (!q) return true;
    return [a.company, a.title, a.notes, a.location_detail].some((v) =>
      (v ?? '').toLowerCase().includes(q),
    );
  });
}

const FLUFF = [
  'senior', 'sr', 'junior', 'jr', 'lead', 'principal', 'staff',
  'early career', 'entry level', 'mid-level', 'mid level',
  'ii', 'iii', 'iv', 'level',
];
const FLUFF_RE = new RegExp(`\\b(${FLUFF.map((w) => w.replace('-', '\\-')).join('|')})\\b\\.?`, 'g');

/** Bucket a raw job title into a broad role category. */
export function normalizeJobTitle(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return 'Other';
  let t = raw.toLowerCase();
  t = t.replace(/[([].*?[)\]]/g, ' ');
  t = t.replace(FLUFF_RE, ' ');
  t = t.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

  const dev = t.includes('engineer') || t.includes('developer');
  if (t.includes('full stack') && dev) return 'Full Stack Developer';
  if (t.includes('front end') || t.includes('frontend') || t.includes('ui engineer')) return 'Front End Developer';
  if (t.includes('back end') || t.includes('backend')) return 'Back End Developer';
  if (t.includes('web') && t.includes('developer')) return 'Web Developer';
  if (t.includes('data') && (t.includes('engineer') || t.includes('scientist') || t.includes('analyst'))) {
    return 'Data/Analytics';
  }
  if (dev) return 'Software Engineer/Developer';
  if (!t) return 'Other';
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface Kpis {
  total: number;
  uniqueCompanies: number;
  last30: number;
  perWeek: number;
  avgMin: number | null;
  avgMax: number | null;
  followUpsDue: number;
  roles: { role: string; count: number }[];
}

function mean(nums: (number | null)[]): number | null {
  const v = nums.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n) && n > 0);
  return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null;
}

export function computeKpis(apps: Application[], today = startOfToday()): Kpis {
  const dates = apps.map((a) => parseDate(a.applied_date)).filter((d): d is Date => !!d);
  const last30 = dates.filter((d) => daysBetween(d, today) <= 30 && d <= today).length;

  let perWeek = 0;
  if (dates.length) {
    const times = dates.map((d) => d.getTime());
    const spanDays = Math.round((Math.max(...times) - Math.min(...times)) / 86_400_000) + 1;
    perWeek = Math.round((dates.length / Math.max(1, spanDays / 7)) * 10) / 10;
  }

  const roleCounts = new Map<string, number>();
  for (const a of apps) {
    const r = normalizeJobTitle(a.title);
    roleCounts.set(r, (roleCounts.get(r) ?? 0) + 1);
  }

  const closed = new Set(['Rejected', 'Withdrawn', 'Ghosted', 'Accepted']);
  const followUpsDue = apps.filter((a) => {
    const d = parseDate(a.next_follow_up_date);
    return d && d <= today && !closed.has(a.status);
  }).length;

  return {
    total: apps.length,
    uniqueCompanies: new Set(apps.map((a) => a.company.trim().toLowerCase())).size,
    last30,
    perWeek,
    avgMin: mean(apps.map((a) => a.salary_min)),
    avgMax: mean(apps.map((a) => a.salary_max)),
    followUpsDue,
    roles: [...roleCounts.entries()]
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
  };
}

export interface SankeyData {
  nodes: { name: string }[];
  links: { source: string; target: string; value: number }[];
  total: number;
  stillApplied: number;
}

/** Flow out of Applied into each current status (Wishlist excluded, no Applied->Applied loop). */
export function buildSankey(apps: Application[]): SankeyData {
  const statuses = apps.map((a) => a.status || 'Unknown').filter((s) => s !== 'Wishlist');
  const counts = new Map<string, number>();
  for (const s of statuses) if (s !== 'Applied') counts.set(s, (counts.get(s) ?? 0) + 1);
  const moved = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return {
    nodes: [{ name: 'Applied' }, ...moved.map(([name]) => ({ name }))],
    links: moved.map(([target, value]) => ({ source: 'Applied', target, value })),
    total: statuses.length,
    stillApplied: statuses.filter((s) => s === 'Applied').length,
  };
}

/** Monthly application counts (YYYY-MM -> count), oldest first. */
export function monthlyCounts(apps: Application[]): { month: string; count: number }[] {
  const m = new Map<string, number>();
  for (const a of apps) {
    const key = a.applied_date?.slice(0, 7);
    if (key) m.set(key, (m.get(key) ?? 0) + 1);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
}
