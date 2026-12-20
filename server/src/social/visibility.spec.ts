import { describe, expect, it } from 'vitest';
import { ageInYears, toDateOnly } from '../common/profile/age.js';
import { adultBornBy } from './visibility.js';

describe('adultBornBy', () => {
  it.each(['2026-12-20', '2028-02-29', '2028-03-01', '2027-02-28', '2030-01-01'])('agrees with ageInYears on %s', (today) => {
    const limit = adultBornBy(today);
    const next = new Date(limit.getTime() + 86_400_000);
    expect(ageInYears(toDateOnly(limit), today)).toBe(18);
    expect(ageInYears(toDateOnly(next), today)).toBe(17);
  });
});
