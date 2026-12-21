import { describe, expect, it } from 'vitest';
import { computeInsights } from './insights';
import { Application } from './models';

const today = new Date(2026, 11, 18); // Friday

let n = 0;
function app(over: Partial<Application>): Application {
  return {
    id: ++n,
    applied_date: '2026-12-01',
    company: 'Acme',
    title: 'Software Engineer',
    location_type: 'Remote',
    location_detail: null,
    salary_min: null,
    salary_max: null,
    link_url: null,
    status: 'Applied',
    description_short: null,
    notes: null,
    next_follow_up_date: null,
    updated_at: '2026-12-01T12:00:00Z',
    ...over,
  };
}

describe('computeInsights', () => {
  const apps = [
    app({ status: 'Applied', applied_date: '2026-12-17' }),
    app({ status: 'Rejected', applied_date: '2026-12-01', updated_at: '2026-12-08T00:00:00Z', location_type: 'Hybrid' }),
    app({ status: 'Interview 1', applied_date: '2026-12-02', updated_at: '2026-12-06T00:00:00Z', salary_min: 120000, salary_max: 140000 }),
    app({ status: 'Offer', applied_date: '2026-11-20', updated_at: '2026-12-10T00:00:00Z' }),
    app({ status: 'Ghosted', applied_date: '2026-10-01' }),
    app({ status: 'Wishlist', applied_date: null }),
  ];
  const i = computeInsights(apps, today);

  it('builds the funnel, excluding wishlist', () => {
    expect(i.sent).toBe(5);
    expect(i.replied).toBe(3); // rejected, interview, offer
    expect(i.interviewed).toBe(2); // interview, offer
    expect(i.offers).toBe(1);
    expect(i.replyRate).toBeCloseTo(0.6);
  });

  it('takes the median days to a reply', () => {
    // 7, 4, 20 -> 7
    expect(i.medianReplyDays).toBe(7);
  });

  it('breaks reply rate down by location', () => {
    const remote = i.byLocation.find((r) => r.label === 'Remote')!;
    expect(remote).toMatchObject({ sent: 4, replied: 2 });
    expect(i.byLocation[0].label).toBe('Remote');
  });

  it('buckets salaries and tracks this week and streaks', () => {
    expect(i.bySalary.find((r) => r.label === '$125k–150k')?.sent).toBe(1);
    expect(i.thisWeek).toBe(1); // Dec 17 is in the week of Mon Dec 14
    expect(i.weekStreak).toBe(1); // nothing the week of Dec 7
    expect(i.daysSinceLast).toBe(1);
    expect(i.calendar).toHaveLength(52);
    expect(i.calendar[51][4]).toMatchObject({ date: '2026-12-18', future: false });
    expect(i.calendar[51][5].future).toBe(true);
  });

  it('summarizes advertised pay across sent applications', () => {
    const s = computeInsights(
      [
        app({ salary_min: 100000, salary_max: 120000, status: 'Rejected' }),
        app({ salary_min: 140000, salary_max: 160000 }),
        app({ salary_max: 90000 }),
        app({}),
        app({ status: 'Wishlist', salary_min: 300000, salary_max: 400000 }),
      ],
      today,
    ).salary;
    expect(s.listed).toBe(3);
    expect(s.avgMin).toBe(120000);
    expect(s.avgMax).toBeCloseTo((120000 + 160000 + 90000) / 3);
    expect(s.lowest).toBe(90000);
    expect(s.highest).toBe(160000);
    expect(s.medianMid).toBe(110000); // midpoints 110k, 150k, 90k
    expect(s.avgMidReplied).toBe(110000);
    expect(s.points).toHaveLength(3);
  });

  it('counts follow-ups that are due, skipping closed applications', () => {
    const n = computeInsights(
      [
        app({ next_follow_up_date: '2026-12-18' }),
        app({ next_follow_up_date: '2026-12-10', status: 'Interview 1' }),
        app({ next_follow_up_date: '2026-12-25' }),
        app({ next_follow_up_date: '2026-12-01', status: 'Rejected' }),
      ],
      today,
    ).followUpsDue;
    expect(n).toBe(2);
  });

  it('averages commutes for in-person roles only', () => {
    const i = computeInsights(
      [
        app({ location_type: 'Hybrid', commute_minutes: 30 }),
        app({ location_type: 'Onsite', commute_minutes: 60 }),
        app({ location_type: 'Remote', commute_minutes: 999 }),
        app({ location_type: 'Hybrid' }),
      ],
      today,
    );
    expect(i.avgCommute).toBe(45);
    expect(i.commuteCount).toBe(2);
  });

  it('counts a technical assessment as reaching the interview stage', () => {
    const i = computeInsights([app({ status: 'Technical Assessment' }), app({ status: 'Applied' })], today);
    expect(i.replied).toBe(1);
    expect(i.interviewed).toBe(1);
  });
});
