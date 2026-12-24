import type { components } from '@/lib/api';

export type Activity = components['schemas']['Activity'];

export type Device = 'phone' | 'other';

/** What a profile reports once its header shows with data (AD-20). */
export type AppearedReport = { personId: string; durationMs: number; device: Device };

/** OKR-1's Passable people count: the people bar is full here. */
export const PEOPLE_GOAL = 40;
/** OKR-4's Passable share of relatives coming back: the came-back bar is full here. */
export const CAME_BACK_GOAL = 0.2;
/** INV-4's 4 s load floor: the load-time bar is full at or under it. */
export const LOAD_FLOOR_MS = 4000;

/** "2026-12" as "December 2026", for the Activity heading. */
export function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1));
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Relatives who came back as a share of relatives with access; none with access has no share. */
export function cameBackShare(activity: Pick<Activity, 'relativesCameBack' | 'relativesWithAccess'>): number | undefined {
  if (activity.relativesWithAccess === 0) {
    return undefined;
  }
  return activity.relativesCameBack / activity.relativesWithAccess;
}

/** The people bar: the count over 40, at most full. */
export function peopleFill(count: number): number {
  return Math.min(count / PEOPLE_GOAL, 1);
}

/** The came-back bar: the share over 20%, at most full. */
export function cameBackFill(share: number | undefined): number {
  return share === undefined ? 0 : Math.min(share / CAME_BACK_GOAL, 1);
}

/** The load-time bar: 4 s over the load time, full at or under 4 s; empty with no load time. */
export function loadFill(ms: number | undefined): number {
  if (ms === undefined) {
    return 0;
  }
  return ms <= LOAD_FLOOR_MS ? 1 : LOAD_FLOOR_MS / ms;
}

/** A share as a whole percent, such as "67%". */
export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** Milliseconds as seconds with one decimal, such as "3.0 s". */
export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

/** "phone" when the browser reports a mobile device, else "other" (AD-20). */
export function deviceOf(browser: { userAgent: string; userAgentData?: { mobile: boolean } }): Device {
  return browser.userAgentData?.mobile || /Mobi|Android/i.test(browser.userAgent) ? 'phone' : 'other';
}
