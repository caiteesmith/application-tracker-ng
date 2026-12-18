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

  it('queues what needs attention, most urgent first', () => {
    const q = computeInsights(
      [
        app({ company: 'Old', status: 'Applied', applied_date: '2026-11-24' }),
        app({ company: 'Late', next_follow_up_date: '2026-12-15', applied_date: '2026-12-10' }),
        app({ company: 'Quiet', status: 'Interview 1', updated_at: '2026-12-01T00:00:00Z', applied_date: '2026-11-28' }),
        app({ company: 'Done', status: 'Rejected', next_follow_up_date: '2026-12-01' }),
      ],
      today,
    ).attention;
    expect(q.map((x) => [x.app.company, x.reason, x.days])).toEqual([
      ['Late', 'overdue', 3],
      ['Quiet', 'gone-quiet', 17],
      ['Old', 'ghosting-soon', 24],
    ]);
  });
});
