import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessCard } from '@/modules/access/components/InvitePage/AccessCard';

const removeAccess = vi.fn();

vi.mock('@/modules/access/services/actions', () => ({ removeAccess: (id: string) => removeAccess(id) }));

const PETER = { id: '00000000-0000-4000-8000-000000000003', firstName: 'Peter', sex: 'male' as const };
const GRACE = { id: '00000000-0000-4000-8000-000000000004', firstName: 'Grace', sex: 'female' as const };

describe('AccessCard', () => {
  beforeEach(() => removeAccess.mockReset());

  it.each([
    [PETER, 'active', "He won't be able to open MyGeneology. His profile stays."],
    [GRACE, 'invited', "She won't be able to open MyGeneology. Her profile stays."],
    [{ ...PETER, firstName: 'Sam', sex: 'unknown' as const }, 'active', "They won't be able to open MyGeneology. Their profile stays."],
  ] as const)('Confirm before removing, Pronouns by sex: asks about %s', (person, status, body) => {
    render(<AccessCard person={person} access={{ status, email: 'x@example.com' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    const sheet = screen.getByRole('alertdialog', { name: `Remove ${person.firstName}'s access?` });
    expect(sheet.textContent).toContain(body);
  });

  it('E01-REQ-08: Remove removes the access', async () => {
    removeAccess.mockResolvedValue({ kind: 'removed' });
    render(<AccessCard person={PETER} access={{ status: 'active', email: 'peter@example.com' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(removeAccess).toHaveBeenCalledWith(PETER.id));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it.each([
    ['failed', "We couldn't remove Peter's access. Try again."],
    ['offline', 'MyGeneology is resting. Try again in a few minutes.'],
  ] as const)('a %s removal says so and keeps Remove access on offer', async (kind, message) => {
    removeAccess.mockResolvedValue({ kind });
    render(<AccessCard person={PETER} access={{ status: 'active', email: 'peter@example.com' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove access' })).toBeTruthy();
  });

  it('Removed access card: says how to give access again, with no Remove access', () => {
    render(<AccessCard person={PETER} access={{ status: 'removed', email: 'peter@example.com' }} />);
    expect(screen.getByText("Peter can't sign in. Invite again to give access.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove access' })).toBeNull();
  });

  it('offers no Remove access to someone never invited', () => {
    render(<AccessCard person={PETER} access={{ status: 'none' }} />);
    expect(screen.queryByRole('button', { name: 'Remove access' })).toBeNull();
  });
});
