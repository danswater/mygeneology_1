import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reportAppeared = vi.fn();

vi.mock('@/modules/activity/services/actions', () => ({ reportAppeared: (report: unknown) => reportAppeared(report) }));

const LOLA = '00000000-0000-4000-8000-000000000001';

describe('AppearedReport', () => {
  beforeEach(() => {
    vi.resetModules();
    reportAppeared.mockReset();
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ name: 'http://localhost/people/lola' } as PerformanceEntry]);
    vi.spyOn(performance, 'now').mockReturnValue(1234.4);
    window.history.replaceState(null, '', '/people/lola');
  });
  afterEach(() => vi.restoreAllMocks());

  it('E01-REQ-37: reports the load time once the profile shows', async () => {
    reportAppeared.mockResolvedValue(undefined);
    const { AppearedReport } = await import('@/modules/activity/components/AppearedReport');
    render(<AppearedReport personId={LOLA} />);
    expect(reportAppeared).toHaveBeenCalledTimes(1);
    expect(reportAppeared).toHaveBeenCalledWith({ personId: LOLA, durationMs: 1234, device: 'other' });
  });

  it('Silent report: a failed report leaves the profile unchanged, with no message', async () => {
    reportAppeared.mockRejectedValue(new Error('network'));
    const { ProfilePage } = await import('@/modules/person/components/ProfilePage');
    const lola = { id: LOLA, firstName: 'Remedios', lastName: 'Reyes', sex: 'female' as const, effectiveLiving: true, family: [] };
    const { container } = render(<ProfilePage person={lola} isAdmin={false} />);
    const before = container.innerHTML;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(reportAppeared).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe(before);
    expect(screen.getByRole('heading', { name: 'Remedios Reyes' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
