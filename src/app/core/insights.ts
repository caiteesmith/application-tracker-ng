import { daysBetween, normalizeJobTitle, parseDate, startOfToday, toIsoDate } from './analytics';
import { Application, CLOSED_STATUSES, NO_REPLY_STATUSES, STAGE_RANK } from './models';

export interface BreakdownRow {
  label: string;
  sent: number;
  replied: number;
  rate: number; // 0..1
}

export interface SalaryStats {
  listed: number; // sent applications with any pay listed
  avgMin: number | null;
  avgMax: number | null;
  lowest: number | null;
  highest: number | null;
  medianMid: number | null;
  avgMidReplied: number | null;
  /** One point per listed application, for the strip plot. */
  points: { mid: number; lo: number; hi: number; replied: boolean; company: string }[];
}

export interface CalendarDay {
  date: string;
  count: number;
  future: boolean;
}

export interface Insights {
  sent: number;
  replied: number;
  interviewed: number;
  offers: number;
  active: number;
  rejected: number;
  ghosted: number;
  withdrawn: number;
  replyRate: number;
  interviewRate: number;
  offerRate: number;
  medianReplyDays: number | null;
  firstApplied: string | null;
  weeksSearching: number;
  daysSinceLast: number | null;
  thisWeek: number;
  avgPerWeek: number; // over the last 8 full weeks
  weekStreak: number;
  weekly: { start: string; count: number }[]; // last 12 weeks, oldest first
  calendar: CalendarDay[][]; // 52 columns of weeks (Mon..Sun), oldest first
  calendarMax: number;
  byLocation: BreakdownRow[];
  byRole: BreakdownRow[];
  bySalary: BreakdownRow[];
  salary: SalaryStats;
  followUpsDue: number;
  /** Average one-way commute across hybrid and onsite applications that have one. */
  avgCommute: number | null;
  commuteCount: number;
}

const sentOnly = (apps: Application[]) => apps.filter((a) => a.status !== 'Wishlist');
const isReply = (a: Application) => !NO_REPLY_STATUSES.has(a.status);
const rank = (a: Application) => STAGE_RANK[a.status] ?? -1;

function startOfWeek(d: Date): Date {
  const r = new Date(d);
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7)); // Monday
  return r;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

function midpoint(a: Application): number | null {
  const lo = a.salary_min || null;
  const hi = a.salary_max || null;
  if (lo && hi) return (lo + hi) / 2;
  return lo ?? hi;
}

function avg(nums: (number | null)[]): number | null {
  const v = nums.filter((n): n is number => n !== null);
  return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null;
}

function breakdown(apps: Application[], key: (a: Application) => string, order?: string[]): BreakdownRow[] {
  const m = new Map<string, { sent: number; replied: number }>();
  for (const a of apps) {
    const k = key(a);
    const row = m.get(k) ?? { sent: 0, replied: 0 };
    row.sent++;
    if (isReply(a)) row.replied++;
    m.set(k, row);
  }
  const rows = [...m.entries()].map(([label, r]) => ({ label, ...r, rate: r.sent ? r.replied / r.sent : 0 }));
  if (order) return rows.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  return rows.sort((a, b) => b.sent - a.sent);
}

const SALARY_BANDS = ['Under $100k', '$100k–125k', '$125k–150k', '$150k+', 'Not listed'];
function salaryBand(a: Application): string {
  const m = midpoint(a);
  if (m === null) return 'Not listed';
  if (m < 100_000) return SALARY_BANDS[0];
  if (m < 125_000) return SALARY_BANDS[1];
  if (m < 150_000) return SALARY_BANDS[2];
  return SALARY_BANDS[3];
}

function salaryStats(apps: Application[]): SalaryStats {
  const withPay = apps.filter((a) => midpoint(a) !== null);
  const mins = withPay.map((a) => a.salary_min || null).filter((n): n is number => n !== null);
  const maxs = withPay.map((a) => a.salary_max || null).filter((n): n is number => n !== null);
  const all = [...mins, ...maxs];
  return {
    listed: withPay.length,
    avgMin: avg(mins),
    avgMax: avg(maxs),
    lowest: all.length ? Math.min(...all) : null,
    highest: all.length ? Math.max(...all) : null,
    medianMid: median(withPay.map((a) => midpoint(a)!)),
    avgMidReplied: avg(withPay.filter(isReply).map(midpoint)),
    points: withPay.map((a) => {
      const mid = midpoint(a)!;
      return { mid, lo: a.salary_min || mid, hi: a.salary_max || mid, replied: isReply(a), company: a.company };
    }),
  };
}

export function computeInsights(all: Application[], today = startOfToday()): Insights {
  const apps = sentOnly(all);
  const sent = apps.length;
  const replied = apps.filter(isReply).length;
  const interviewed = apps.filter((a) => rank(a) >= 2).length;
  const offers = apps.filter((a) => rank(a) >= 5).length;
  const pct = (n: number) => (sent ? n / sent : 0);

  // Time to reply: applied date to the last edit of a replied application (no status history is stored).
  const replyDays = apps
    .filter(isReply)
    .map((a) => {
      const ap = parseDate(a.applied_date);
      const up = parseDate(a.updated_at ?? null);
      return ap && up ? daysBetween(ap, up) : null;
    })
    .filter((d): d is number => d !== null && d >= 0);

  const dates = apps.map((a) => parseDate(a.applied_date)).filter((d): d is Date => !!d && d <= today);
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const first = sorted[0] ?? null;
  const last = sorted[sorted.length - 1] ?? null;

  // Weekly counts
  const thisMonday = startOfWeek(today);
  const weekKey = (d: Date) => toIsoDate(startOfWeek(d));
  const perWeek = new Map<string, number>();
  for (const d of dates) perWeek.set(weekKey(d), (perWeek.get(weekKey(d)) ?? 0) + 1);

  const weekly = Array.from({ length: 12 }, (_, i) => {
    const start = toIsoDate(addDays(thisMonday, -7 * (11 - i)));
    return { start, count: perWeek.get(start) ?? 0 };
  });
  const last8 = Array.from({ length: 8 }, (_, i) => perWeek.get(toIsoDate(addDays(thisMonday, -7 * (i + 1)))) ?? 0);

  let weekStreak = 0;
  let cursor = (perWeek.get(toIsoDate(thisMonday)) ?? 0) > 0 ? thisMonday : addDays(thisMonday, -7);
  while ((perWeek.get(toIsoDate(cursor)) ?? 0) > 0) {
    weekStreak++;
    cursor = addDays(cursor, -7);
  }

  // Activity calendar: 26 weeks, Monday-first columns
  const perDay = new Map<string, number>();
  for (const d of dates) perDay.set(toIsoDate(d), (perDay.get(toIsoDate(d)) ?? 0) + 1);
  const calStart = addDays(thisMonday, -7 * 51);
  const calendar: CalendarDay[][] = [];
  let calendarMax = 0;
  for (let w = 0; w < 52; w++) {
    const col: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(calStart, w * 7 + d);
      const key = toIsoDate(day);
      const count = perDay.get(key) ?? 0;
      calendarMax = Math.max(calendarMax, count);
      col.push({ date: key, count, future: day > today });
    }
    calendar.push(col);
  }

  const followUpsDue = all.filter((a) => {
    const f = parseDate(a.next_follow_up_date);
    return !!f && f <= today && !CLOSED_STATUSES.has(a.status) && a.status !== 'Wishlist';
  }).length;

  const commutes = apps
    .filter((a) => (a.location_type === 'Hybrid' || a.location_type === 'Onsite') && a.commute_minutes)
    .map((a) => a.commute_minutes as number);

  return {
    avgCommute: commutes.length ? Math.round(commutes.reduce((s, n) => s + n, 0) / commutes.length) : null,
    commuteCount: commutes.length,
    sent,
    replied,
    interviewed,
    offers,
    active: apps.filter((a) => !CLOSED_STATUSES.has(a.status)).length,
    rejected: apps.filter((a) => a.status === 'Rejected').length,
    ghosted: apps.filter((a) => a.status === 'Ghosted').length,
    withdrawn: apps.filter((a) => a.status === 'Withdrawn').length,
    replyRate: pct(replied),
    interviewRate: pct(interviewed),
    offerRate: pct(offers),
    medianReplyDays: median(replyDays),
    firstApplied: first ? toIsoDate(first) : null,
    weeksSearching: first ? Math.max(1, Math.ceil((daysBetween(first, today) + 1) / 7)) : 0,
    daysSinceLast: last ? daysBetween(last, today) : null,
    thisWeek: perWeek.get(toIsoDate(thisMonday)) ?? 0,
    avgPerWeek: Math.round((last8.reduce((s, n) => s + n, 0) / 8) * 10) / 10,
    weekStreak,
    weekly,
    calendar,
    calendarMax,
    byLocation: breakdown(apps, (a) => a.location_type ?? 'Unknown', ['Remote', 'Hybrid', 'Onsite', 'Unknown']),
    byRole: breakdown(apps, (a) => normalizeJobTitle(a.title)).slice(0, 6),
    bySalary: breakdown(apps, salaryBand, SALARY_BANDS),
    salary: salaryStats(apps),
    followUpsDue,
  };
}
