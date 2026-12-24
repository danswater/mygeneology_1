import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActivityPage } from '@/modules/activity/components/ActivityPage';
import type { Activity } from '@/modules/activity/services';

const DECEMBER: Activity = { month: '2026-12', peopleCount: 12, relativesWithAccess: 3, relativesCameBack: 2, phoneAppearP75Ms: 2800, anyActivity: true };

function bar(label: string): string | null {
  return screen.getByRole('progressbar', { name: label }).getAttribute('aria-valuenow');
}

function row(label: string): string {
  return screen.getByText(label).closest('div')?.parentElement?.textContent ?? '';
}

describe('ActivityPage', () => {
  it('Heading, labels, Large number, Progress bar, goals, Footnote', () => {
    render(<ActivityPage activity={DECEMBER} />);
    expect(screen.getByRole('heading', { name: 'Activity · December 2026' })).toBeTruthy();
    expect(row('People in the family record')).toBe('People in the family recordGoal: 40 · good: 8012');
    expect(row('Relatives who came back this month')).toBe('Relatives who came back this month2 of 3 relatives with access · goal 20%67%');
    expect(row('Phone load time, 3 in 4 opens')).toBe('Phone load time, 3 in 4 opensMust stay under 4 s · good: 2.5 s2.8 s');
    expect(screen.getAllByRole('progressbar')).toHaveLength(3);
    expect(screen.getByText('Only you see this page. Counts leave out you and hidden people.')).toBeTruthy();
  });

  it('Came-back row: "2 of 3 relatives with access" and 67%', () => {
    render(<ActivityPage activity={DECEMBER} />);
    expect(screen.getByText('2 of 3 relatives with access · goal 20%')).toBeTruthy();
    expect(screen.getByText('67%')).toBeTruthy();
  });

  it('People bar, Came-back bar, Load-time bar: 10 people, share 30%, load time 5 s', () => {
    render(<ActivityPage activity={{ ...DECEMBER, peopleCount: 10, relativesCameBack: 3, relativesWithAccess: 10, phoneAppearP75Ms: 5000 }} />);
    expect(bar('People in the family record')).toBe('25');
    expect(bar('Relatives who came back this month')).toBe('100');
    expect(bar('Phone load time, 3 in 4 opens')).toBe('80');
    expect(screen.getByText('5.0 s')).toBeTruthy();
  });

  it('No phone opens yet: a dash and why, with the other rows showing', () => {
    render(<ActivityPage activity={{ ...DECEMBER, phoneAppearP75Ms: undefined }} />);
    expect(row('Phone load time, 3 in 4 opens')).toBe('Phone load time, 3 in 4 opensMust stay under 4 s · good: 2.5 sNo phone opens yet this month–');
    expect(bar('Phone load time, 3 in 4 opens')).toBe('0');
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('67%')).toBeTruthy();
  });

  it('No activity yet: only the admin has caused events', () => {
    render(<ActivityPage activity={{ month: '2026-12', peopleCount: 1, relativesWithAccess: 0, relativesCameBack: 0, anyActivity: false }} />);
    expect(screen.getByRole('heading', { name: 'Activity · December 2026' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'No activity yet' })).toBeTruthy();
    expect(screen.getByText('Numbers appear once relatives start opening profiles.')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows zeros once any relative has caused an event', () => {
    render(<ActivityPage activity={{ month: '2027-01', peopleCount: 12, relativesWithAccess: 3, relativesCameBack: 0, anyActivity: true }} />);
    expect(screen.getByText('0 of 3 relatives with access · goal 20%')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Activity · January 2027' })).toBeTruthy();
  });

  it('shows the real share past 100% in a month with removals', () => {
    render(<ActivityPage activity={{ ...DECEMBER, relativesCameBack: 4, relativesWithAccess: 3 }} />);
    expect(screen.getByText('133%')).toBeTruthy();
    expect(bar('Relatives who came back this month')).toBe('100');
  });
});
