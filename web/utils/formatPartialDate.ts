import type { components } from '@/lib/api';

type PartialDate = components['schemas']['PartialDate'];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Formats a partial date as the family writes it (AD-5, E01-REQ-10):
 * "about 1941", "March 1941", "12 March 1941". "about" comes first when marked.
 */
export function formatPartialDate(date: PartialDate): string {
  const month = date.month ? MONTHS[date.month - 1] : undefined;
  const parts = [date.about ? 'about' : undefined, month && date.day ? String(date.day) : undefined, month, String(date.year)];
  return parts.filter(Boolean).join(' ');
}

/** Month names for the partial date input, January first. */
export const MONTH_NAMES: readonly string[] = MONTHS;
