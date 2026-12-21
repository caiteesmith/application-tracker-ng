import { Application } from './models';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const base = {
  location_detail: null,
  salary_min: null,
  salary_max: null,
  link_url: null,
  description_short: null,
  notes: null,
  next_follow_up_date: null,
};

type Row = [company: string, title: string, status: string, loc: string, appliedDaysAgo: number | null, updatedDaysAgo: number, salary?: [number, number]];

// Compact rows; dates are relative so the demo never goes stale.
const ROWS: Row[] = [
  ['Gringotts', 'Backend Developer (Vault APIs)', 'Recruiter Screen', 'Remote', 12, 5, [110000, 135000]],
  ['Daily Prophet', 'Full Stack Engineer II', 'Applied', 'Remote', 2, 2],
  ['Ollivanders', 'Front End Developer', 'Applied', 'Onsite', 55, 55],
  ['St Mungo’s', 'Software Engineer', 'Final Round', 'Hybrid', 20, 13, [125000, 140000]],
  ['Nimbus Racing Broom Co.', 'Sr. Software Engineer', 'Offer', 'Remote', 26, 3, [140000, 160000]],
  ['Honeydukes', 'Web Developer', 'Wishlist', 'Onsite', null, 6],
  ['Flourish & Blotts', 'Software Engineer, Catalog', 'Rejected', 'Hybrid', 33, 24, [95000, 115000]],
  ['Leaky Cauldron Group', 'Backend Engineer', 'Applied', 'Remote', 23, 23, [120000, 140000]],
  ['Floo Network Authority', 'Platform Engineer', 'Interview 2+', 'Remote', 18, 4, [135000, 155000]],
  ['Quality Quidditch Supplies', 'Full Stack Developer', 'Rejected', 'Onsite', 40, 31],
  ['Knight Bus Transit', 'Senior Backend Developer (.NET)', 'Applied', 'Remote', 6, 6, [130000, 150000]],
  ['Borgin & Burkes', 'Software Engineer', 'Withdrawn', 'Onsite', 47, 40],
  ['Owl Post Logistics', 'Backend Developer', 'Ghosted', 'Remote', 70, 70],
  ['Madam Malkin’s', 'Front End Engineer', 'Rejected', 'Hybrid', 61, 50, [90000, 105000]],
  ['Zonko’s', 'Web Developer', 'Ghosted', 'Hybrid', 82, 82],
  ['Department of Mysteries', 'Data Engineer', 'Rejected', 'Onsite', 52, 45],
  ['Eeylops Owl Emporium', 'Software Engineer II', 'Applied', 'Remote', 9, 9, [115000, 130000]],
  ['Wizarding Wireless Network', 'Full Stack Engineer', 'Interview 1', 'Remote', 15, 12, [120000, 145000]],
  ['Slug & Jiggers', 'Backend Developer', 'Rejected', 'Remote', 28, 21],
  ['Three Broomsticks', 'Web Developer', 'Applied', 'Onsite', 1, 1],
  ['Puddifoot’s', 'Front End Developer', 'Ghosted', 'Onsite', 90, 90],
  ['Gladrags Wizardwear', 'Senior Software Engineer', 'Applied', 'Hybrid', 4, 4, [135000, 150000]],
  ['Magical Menagerie', 'Software Engineer', 'Technical Assessment', 'Hybrid', 25, 6],
  ['Scrivenshaft’s', 'Backend Engineer II', 'Rejected', 'Remote', 36, 30, [110000, 130000]],
  ['Wiseacre’s Wizarding Equipment', 'Full Stack Developer', 'Applied', 'Remote', 11, 11],
  ['Dervish & Banges', 'Software Engineer', 'Ghosted', 'Remote', 64, 64],
  ['Hog’s Head Holdings', 'Backend Developer', 'Applied', 'Unknown', 17, 17],
];

export const DEMO_APPLICATIONS: Application[] = [
  {
    ...base,
    id: 'demo-1',
    company: 'Ministry of Magic',
    title: 'Senior Auror',
    status: 'Interview 1',
    location_type: 'Hybrid',
    location_detail: 'London, UK (Level Two)',
    salary_min: 120000,
    salary_max: 150000,
    link_url: 'https://ministry.example/jobs/auror',
    description_short: 'High-risk field role focused on dark wizard containment and magical law enforcement.',
    notes: 'Kingsley seemed impressed; asked about Patronus proficiency.',
    applied_date: daysAgo(9),
    next_follow_up_date: daysAgo(-2),
    updated_at: daysAgo(3) + 'T12:00:00Z',
  },
  {
    ...base,
    id: 'demo-2',
    company: "Weasleys' Wizard Wheezes",
    title: 'Magical Product Engineer',
    status: 'Applied',
    location_type: 'Onsite',
    location_detail: 'Diagon Alley, London',
    salary_min: 85000,
    salary_max: 110000,
    link_url: 'https://weasley.example/jobs/product-engineer',
    description_short: 'R&D for joke products, portable swamps, enchanted fireworks, and novelty magic.',
    notes: "Job description says 'sense of humor required.' Perfect culture fit.",
    applied_date: daysAgo(8),
    next_follow_up_date: daysAgo(1),
    updated_at: daysAgo(8) + 'T12:00:00Z',
  },
  {
    ...base,
    id: 'demo-3',
    company: 'Hogwarts School of Witchcraft & Wizardry',
    title: 'Defense Against the Dark Arts Professor',
    status: 'Rejected',
    location_type: 'Onsite',
    location_detail: 'Highlands, Scotland',
    salary_min: 95000,
    salary_max: 130000,
    description_short: 'One-year renewable contract. Historically unstable role. Must be comfortable with curses.',
    notes: "Letter said: 'Position filled by unexpected candidate.' Figures.",
    applied_date: daysAgo(40),
    updated_at: daysAgo(27) + 'T12:00:00Z',
  },
  ...ROWS.map(([company, title, status, loc, applied, updated, sal], i) => ({
    ...base,
    id: `demo-${i + 4}`,
    company,
    title,
    status,
    location_type: loc,
    applied_date: applied === null ? null : daysAgo(applied),
    updated_at: daysAgo(updated) + 'T12:00:00Z',
    salary_min: sal?.[0] ?? null,
    salary_max: sal?.[1] ?? null,
    // Sample commutes for in-person roles so the demo shows them.
    commute_minutes: loc === 'Hybrid' || loc === 'Onsite' ? 20 + ((i * 7) % 45) : null,
    office_days: loc === 'Hybrid' ? 3 : loc === 'Onsite' ? 5 : null,
  })),
];
