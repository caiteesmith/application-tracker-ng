export const STATUS_OPTIONS = [
  'Wishlist',
  'Applied',
  'Recruiter Screen',
  'Technical Assessment',
  'Interview 1',
  'Interview 2+',
  'Final Round',
  'Offer',
  'Accepted',
  'Rejected',
  'Withdrawn',
  'Ghosted',
] as const;

export const LOCATION_TYPES = ['Remote', 'Hybrid', 'Onsite', 'Unknown'] as const;

/** Still-open statuses that flip to Ghosted once the application is old enough. */
export const GHOSTABLE_STATUSES = new Set<string>([
  'Applied',
  'Recruiter Screen',
  'Technical Assessment',
  'Interview 1',
  'Interview 2+',
  'Final Round',
]);

export const GHOST_AFTER_DAYS = 30;

export interface Application {
  id: number | string;
  applied_date: string | null; // YYYY-MM-DD
  company: string;
  title: string;
  location_type: string | null;
  location_detail: string | null;
  salary_min: number | null;
  salary_max: number | null;
  link_url: string | null;
  status: string;
  description_short: string | null;
  notes: string | null;
  next_follow_up_date: string | null;
  /** One-way commute, for hybrid and onsite roles. */
  commute_minutes?: number | null;
  /** Days per week in the office. */
  office_days?: number | null;
  created_at?: string;
  updated_at?: string;
  /** Display-only: true when the status shows Ghosted because of age, not because it was saved that way. */
  auto_ghosted?: boolean;
}

export type ApplicationInput = Omit<Application, 'id' | 'created_at' | 'updated_at'>;

export interface Snapshot {
  id: number;
  application_id: number;
  image_path: string;
  captured_at: string;
  url?: string;
}

export interface Filters {
  statuses: string[];
  locations: string[];
  search: string;
}

export const CLOSED_STATUSES = new Set<string>(['Rejected', 'Withdrawn', 'Ghosted', 'Accepted']);

/** Statuses that count as hearing back from the company. A rejection is a reply. */
export const NO_REPLY_STATUSES = new Set<string>(['Wishlist', 'Applied', 'Ghosted', 'Withdrawn']);

/** How far an application has progressed. Closed statuses have no known stage. */
export const STAGE_RANK: Record<string, number> = {
  Applied: 0,
  'Recruiter Screen': 1,
  'Technical Assessment': 2,
  'Interview 1': 2,
  'Interview 2+': 3,
  'Final Round': 4,
  Offer: 5,
  Accepted: 6,
};

export interface BoardColumn {
  key: string;
  label: string;
  statuses: string[];
}

export const BOARD_COLUMNS: BoardColumn[] = [
  { key: 'wishlist', label: 'Wishlist', statuses: ['Wishlist'] },
  { key: 'applied', label: 'Applied', statuses: ['Applied'] },
  { key: 'screen', label: 'Screening', statuses: ['Recruiter Screen'] },
  { key: 'interview', label: 'Interviewing', statuses: ['Technical Assessment', 'Interview 1', 'Interview 2+', 'Final Round'] },
  { key: 'offer', label: 'Offer', statuses: ['Offer', 'Accepted'] },
  { key: 'closed', label: 'Closed', statuses: ['Rejected', 'Withdrawn', 'Ghosted'] },
];

export interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_path: string | null;
  home_location: string | null;
  target_salary: number | null;
  preferred_location_types: string[];
}

/** Roles where a commute matters. */
export const IN_PERSON = new Set<string>(['Hybrid', 'Onsite']);
