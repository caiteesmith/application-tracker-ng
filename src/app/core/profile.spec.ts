import { describe, expect, it } from 'vitest';
import { commuteLabel, directionsUrl, displayName, initials } from './profile';

describe('displayName and initials', () => {
  it('uses first and last name when present', () => {
    const p = { first_name: 'Caitee', last_name: 'Smith' };
    expect(displayName(p, 'caiteee@gmail.com')).toBe('Caitee Smith');
    expect(initials(p, 'caiteee@gmail.com')).toBe('CS');
  });

  it('copes with one name, blanks, and no profile', () => {
    expect(initials({ first_name: 'Caitee', last_name: '  ' })).toBe('C');
    expect(displayName({ first_name: ' ', last_name: null }, 'caitee.s@x.com')).toBe('caitee.s');
    expect(initials(null, 'caitee.s@x.com')).toBe('CA');
    expect(initials(null, null)).toBe('?');
    expect(displayName(null, null)).toBe('You');
  });
});

describe('directionsUrl', () => {
  it('builds a Google Maps directions link from home base to the job', () => {
    const url = directionsUrl('Vernon, NJ', 'Morristown, NJ')!;
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/dir/');
    expect(u.searchParams.get('origin')).toBe('Vernon, NJ');
    expect(u.searchParams.get('destination')).toBe('Morristown, NJ');
    expect(u.searchParams.get('api')).toBe('1');
  });

  it('returns null without both ends', () => {
    expect(directionsUrl('', 'Morristown, NJ')).toBeNull();
    expect(directionsUrl('Vernon, NJ', null)).toBeNull();
  });
});

describe('commuteLabel', () => {
  it('summarizes minutes and office days', () => {
    expect(commuteLabel(45, 3)).toBe('45 min, 3d/wk');
    expect(commuteLabel(45, null)).toBe('45 min');
    expect(commuteLabel(null, 5)).toBe('5d/wk');
    expect(commuteLabel(null, null)).toBeNull();
  });
});
