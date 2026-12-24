import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HideButton } from '@/modules/hide/components/HideButton';
import { readUndoNote } from '@/modules/hide/services';

const hidePerson = vi.fn();
const router = { back: vi.fn(), refresh: vi.fn(), replace: vi.fn() };

vi.mock('@/modules/hide/services/actions', () => ({ hidePerson: (id: string) => hidePerson(id) }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const RICHARD = { id: '00000000-0000-4000-8000-0000000000aa', firstName: 'Richard', sex: 'male' as const };

/** The tab's history as the Navigation API lists it: this site's entries only, the last one current. */
function history(...paths: string[]) {
  const entries = paths.map((path) => ({ url: new URL(path, window.location.origin).href }));
  Object.defineProperty(window, 'navigation', {
    configurable: true,
    value: { currentEntry: { index: entries.length - 1 }, entries: () => entries },
  });
}

describe('HideButton', () => {
  beforeEach(() => {
    hidePerson.mockReset();
    Object.values(router).forEach((fn) => fn.mockReset());
    window.sessionStorage.clear();
    window.history.pushState({}, '', `/people/${RICHARD.id}`);
    history('/search', `/people/${RICHARD.id}`);
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(window, 'navigation');
  });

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

  it.each([
    ["the hidden person's own Edit page", [`/people/${RICHARD.id}/edit`, `/people/${RICHARD.id}`]],
    ['Sign in', ['/sign-in', `/people/${RICHARD.id}`]],
    ['another site, or none', [`/people/${RICHARD.id}`]],
  ])("Undo: goes to the admin's own profile when the previous screen is %s", async (_, paths) => {
    hidePerson.mockResolvedValue({ kind: 'done' });
    history(...paths);
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('a second tap once hidden neither hides again nor goes back twice', async () => {
    hidePerson.mockResolvedValue({ kind: 'done' });
    render(<HideButton person={RICHARD} name="Richard Reyes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Richard from the family record' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Hid/ }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(hidePerson).toHaveBeenCalledTimes(1);
    expect(router.back).toHaveBeenCalledTimes(1);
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
