import { describe, expect, it } from 'vitest';
import { formatTimeAgo } from './formatTimeAgo';

describe('formatTimeAgo', () => {
  const now = new Date(2026, 11, 24, 9, 0);

  it.each([
    [new Date(2026, 11, 24, 0, 5), 'today'],
    [new Date(2026, 11, 23, 23, 50), 'yesterday'],
    [new Date(2026, 11, 21, 18, 0), '3 days ago'],
    [new Date(2026, 10, 24, 9, 0), '30 days ago'],
    [new Date(2026, 10, 20, 9, 0), 'a month ago'],
    [new Date(2026, 8, 1, 9, 0), '3 months ago'],
    [new Date(2025, 11, 1, 9, 0), 'a year ago'],
    [new Date(2023, 5, 1, 9, 0), '3 years ago'],
    // A clock a little behind the server's still reads today.
    [new Date(2026, 11, 24, 9, 1), 'today'],
  ])('%s reads "%s"', (then, want) => {
    expect(formatTimeAgo(then.toISOString(), now)).toBe(want);
  });
});
