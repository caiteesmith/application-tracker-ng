import { describe, expect, it } from 'vitest';
import { applyGhosting, buildSankey, computeKpis, filterApplications, normalizeJobTitle } from './analytics';
import { Application, LOCATION_TYPES, STATUS_OPTIONS } from './models';

const today = new Date(2026, 11, 18);

function app(over: Partial<Application>): Application {
  return {
    id: Math.random(),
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
    ...over,
  };
}

describe('normalizeJobTitle', () => {
  it.each([
    ['Senior Software Engineer (.NET/Azure)', 'Software Engineer/Developer'],
    ['Sr. Full-Stack Developer', 'Full Stack Developer'],
    ['Software Engineer II', 'Software Engineer/Developer'],
    ['Backend Developer', 'Back End Developer'],
    ['Lead Front End Engineer', 'Front End Developer'],
    ['Senior Data Engineer', 'Data/Analytics'],
    ['Marketing Manager', 'Marketing Manager'],
    ['Staffing Coordinator', 'Staffing Coordinator'],
    ['', 'Other'],
  ])('%s -> %s', (raw, expected) => {
    expect(normalizeJobTitle(raw)).toBe(expected);
  });
});

describe('applyGhosting', () => {
  it('ghosts open applications 30+ days old, leaves closed and recent ones alone', () => {
    const out = applyGhosting(
      [
        app({ status: 'Applied', applied_date: '2026-11-18' }),
        app({ status: 'Interview 1', applied_date: '2026-11-01' }),
        app({ status: 'Technical Assessment', applied_date: '2026-11-01' }),
        app({ status: 'Applied', applied_date: '2026-11-19' }),
        app({ status: 'Rejected', applied_date: '2026-01-01' }),
        app({ status: 'Applied', applied_date: null }),
      ],
      today,
    );
    expect(out.map((a) => a.status)).toEqual(['Ghosted', 'Ghosted', 'Ghosted', 'Applied', 'Rejected', 'Applied']);
  });
});

describe('filterApplications', () => {
  const all = { statuses: [...STATUS_OPTIONS], locations: [...LOCATION_TYPES], search: '' };
  const apps = [
    app({ company: 'Veeam', status: 'Applied', location_type: 'Remote' }),
    app({ company: 'Pearson', status: 'Rejected', location_type: 'Hybrid', notes: 'Albany' }),
    app({ company: 'Nulls', location_type: null }),
  ];
  it('filters by status, location (null counts as Unknown), and search', () => {
    expect(filterApplications(apps, { ...all, statuses: ['Rejected'] })).toHaveLength(1);
    expect(filterApplications(apps, { ...all, locations: ['Unknown'] })[0].company).toBe('Nulls');
    expect(filterApplications(apps, { ...all, search: 'albany' })[0].company).toBe('Pearson');
  });
});

describe('computeKpis', () => {
  it('computes totals, last-30, per-week, salary averages and follow-ups', () => {
    const k = computeKpis(
      [
        app({ company: 'A', applied_date: '2026-12-15', salary_min: 100000, salary_max: 120000, next_follow_up_date: '2026-12-18' }),
        app({ company: 'a', applied_date: '2026-12-01', salary_min: 0 }),
        app({ company: 'B', applied_date: '2026-10-01', status: 'Rejected', next_follow_up_date: '2026-10-10' }),
      ],
      today,
    );
    expect(k.total).toBe(3);
    expect(k.uniqueCompanies).toBe(2);
    expect(k.last30).toBe(2);
    expect(k.avgMin).toBe(100000); // zeros ignored
    expect(k.followUpsDue).toBe(1); // rejected one excluded
    expect(k.perWeek).toBeCloseTo(3 / (76 / 7), 1);
  });
});

describe('buildSankey', () => {
  it('excludes Wishlist and draws no Applied->Applied link', () => {
    const s = buildSankey([
      app({ status: 'Applied' }),
      app({ status: 'Applied' }),
      app({ status: 'Rejected' }),
      app({ status: 'Wishlist' }),
    ]);
    expect(s.total).toBe(3);
    expect(s.stillApplied).toBe(2);
    expect(s.links).toEqual([{ source: 'Applied', target: 'Rejected', value: 1 }]);
  });
});
