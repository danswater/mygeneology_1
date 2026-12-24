const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How long ago a time was, by calendar days in the viewer's own time zone:
 * "today", "yesterday", "3 days ago", then months and years.
 */
export function formatTimeAgo(iso: string, now: Date): string {
  const then = new Date(iso);
  const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(then)) / DAY_MS));
  if (days === 0) {
    return 'today';
  }
  if (days === 1) {
    return 'yesterday';
  }
  if (days < 31) {
    return `${days} days ago`;
  }
  const months = (now.getFullYear() - then.getFullYear()) * 12 + now.getMonth() - then.getMonth();
  if (months < 12) {
    return months <= 1 ? 'a month ago' : `${months} months ago`;
  }
  const years = Math.floor(months / 12);
  return years === 1 ? 'a year ago' : `${years} years ago`;
}

// Helpers

// Midnight in the viewer's zone; rounding the difference absorbs a daylight saving hour.
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
