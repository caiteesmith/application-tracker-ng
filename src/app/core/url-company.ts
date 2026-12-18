/** Guess a company name from a job posting URL. Returns null when the URL doesn't say. */

const JOB_BOARDS = new Set([
  'linkedin', 'indeed', 'glassdoor', 'ziprecruiter', 'monster', 'dice', 'builtin', 'wellfound',
  'simplyhired', 'careerbuilder', 'google', 'usajobs', 'handshake', 'otta', 'welcometothejungle',
]);

const GENERIC_LABELS = new Set(['www', 'careers', 'career', 'jobs', 'job', 'apply', 'boards', 'job-boards', 'recruiting', 'talent', 'hire', 'work', 'en', 'us']);

function titleCase(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/[-_+.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function companyFromUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);
  const first = parts[0];

  // Hosted applicant-tracking systems put the company in the path or subdomain.
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const slug = url.searchParams.get('for') ?? first;
    return slug && slug !== 'embed' ? titleCase(slug) : null;
  }
  if (host === 'jobs.lever.co' || host === 'jobs.ashbyhq.com' || host === 'apply.workable.com' || host === 'jobs.smartrecruiters.com') {
    return first ? titleCase(first) : null;
  }
  if (host.endsWith('.myworkdayjobs.com') || host.endsWith('.bamboohr.com') || host.endsWith('.breezy.hr') || host.endsWith('.recruitee.com')) {
    return titleCase(host.split('.')[0]);
  }
  if (host.endsWith('.icims.com')) {
    const sub = host.split('.')[0].replace(/^(careers|jobs)-/, '').replace(/-(careers|jobs)$/, '');
    return titleCase(sub);
  }
  if (host.endsWith('.jobvite.com') && first) return titleCase(first);

  // Otherwise use the site's own name, e.g. careers.veeam.com -> Veeam.
  const labels = host.split('.');
  if (labels.length < 2) return null;
  const sld = labels[labels.length - 2];
  const name = ['co', 'com', 'org', 'net', 'ac', 'gov'].includes(sld) && labels.length >= 3 ? labels[labels.length - 3] : sld;
  if (!name || JOB_BOARDS.has(name) || GENERIC_LABELS.has(name)) return null;
  return titleCase(name);
}
