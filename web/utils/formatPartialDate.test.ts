import { describe, expect, it } from 'vitest';
import { formatPartialDate } from '@/utils/formatPartialDate';

describe('formatPartialDate', () => {
  it.each([
    [{ year: 1941, about: true }, 'about 1941'],
    [{ year: 1941, month: 3, about: false }, 'March 1941'],
    [{ year: 1941, month: 3, day: 12, about: false }, '12 March 1941'],
    [{ year: 1915, month: 3, day: 12, about: true }, 'about 12 March 1915'],
    [{ year: 1941, about: false }, '1941'],
    [{ year: 1941, month: 12, about: true }, 'about December 1941'],
  ])('formats %o as %s', (date, expected) => {
    expect(formatPartialDate(date)).toBe(expected);
  });

  it('never invents a day or month', () => {
    expect(formatPartialDate({ year: 1941, about: false })).not.toMatch(/January|1 /);
  });
});
