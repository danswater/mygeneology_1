import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HideButton } from '@/modules/hide/components/HideButton';
import { readUndoNote } from '@/modules/hide/services';

const hidePerson = vi.fn();
const router = { back: vi.fn(), refresh: vi.fn(), replace: vi.fn() };

vi.mock('@/modules/hide/services/actions', () => ({ hidePerson: (id: string) => hidePerson(id) }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const RICHARD = { id: '00000000-0000-4000-8000-0000000000aa', firstName: 'Richard', sex: 'male' as const };

describe('HideButton', () => {
  beforeEach(() => {
    hidePerson.mockReset();
    Object.values(router).forEach((fn) => fn.mockReset());
    window.sessionStorage.clear();
    window.history.pushState({}, '', '/people/aa');
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ['male', 'He and his family links disappear for everyone. You can restore him from Hidden people.'],
    ['female', 'She and her family links disappear for everyone. You can restore her from Hidden people.'],
    ['unknown', 'They and their family links disappear for everyone. You can restore them from Hidden people.'],
  ] as const)('Confirm before hiding, Pronouns by sex: asks about a %s person', (sex, body) => {
    render(<HideButton person={{ ...RICHARD, sex }} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    const sheet = screen.getByRole('alertdialog', { name: 'Hide Richard Reyes from the family record?' });
    expect(sheet.textContent).toContain(body);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBe(document.activeElement);
  });

  it('Cancel closes the sheet and hides nobody', () => {
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(hidePerson).not.toHaveBeenCalled();
  });

  it('Undo: hides, goes back to the previous screen and leaves the Undo note for 8 seconds', async () => {
    hidePerson.mockResolvedValue({ kind: 'done' });
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    const now = Date.now();
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(hidePerson).toHaveBeenCalledWith(RICHARD.id);
    const note = readUndoNote(Date.now());
    expect(note).toMatchObject({ personId: RICHARD.id, name: 'Richard Reyes' });
    expect(note!.until - now).toBeGreaterThanOrEqual(8000);
    expect(note!.until - now).toBeLessThan(9000);
    expect(readUndoNote(note!.until)).toBeUndefined();
    // The previous screen is read again once it shows.
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("Undo: goes to the admin's own profile when the previous screen is the hidden person's own", async () => {
    hidePerson.mockResolvedValue({ kind: 'done' });
    window.history.pushState({}, '', `/people/${RICHARD.id}/edit`);
    window.history.pushState({}, '', `/people/${RICHARD.id}`);
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    // The browser goes back to the Edit page, which is now not available.
    await act(async () => {
      window.history.replaceState({}, '', `/people/${RICHARD.id}/edit`);
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('keeps the profile and says so when the hide fails', async () => {
    hidePerson.mockResolvedValue({ kind: 'failed' });
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect((await screen.findByRole('alert')).textContent).toBe("We couldn't hide Richard. Try again.");
    expect(router.back).not.toHaveBeenCalled();
    expect(readUndoNote(Date.now())).toBeUndefined();
  });
});
