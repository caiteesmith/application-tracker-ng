import { describe, expect, it } from 'vitest';
import { companyFromUrl } from './url-company';

describe('companyFromUrl', () => {
  it.each([
    ['https://boards.greenhouse.io/inspirafinancial/jobs/123', 'Inspirafinancial'],
    ['https://job-boards.greenhouse.io/sage-publishing/jobs/9', 'Sage Publishing'],
    ['https://boards.greenhouse.io/embed/job_app?for=veeam&token=1', 'Veeam'],
    ['https://jobs.lever.co/acme-corp/abc-123', 'Acme Corp'],
    ['https://jobs.ashbyhq.com/ramp/xyz', 'Ramp'],
    ['https://pearson.wd5.myworkdayjobs.com/en-US/External/job/1', 'Pearson'],
    ['https://careers-medix.icims.com/jobs/1/job', 'Medix'],
    ['https://careers.veeam.com/vacancies/123', 'Veeam'],
    ['https://www.valley.com/careers', 'Valley'],
    ['careers.sagepub.co.uk/job/1', 'Sagepub'],
  ])('%s -> %s', (url, expected) => {
    expect(companyFromUrl(url)).toBe(expected);
  });

  it.each([
    'https://www.linkedin.com/jobs/view/123',
    'https://www.indeed.com/viewjob?jk=1',
    'not a url at all',
    '',
  ])('returns null for %s', (url) => {
    expect(companyFromUrl(url)).toBeNull();
  });
});
