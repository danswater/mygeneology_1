import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UndoNote } from '@/modules/hide/components/UndoNote';
import { RECORD_CHANGED, readUndoNote, saveUndoNote } from '@/modules/hide/services';

const restorePerson = vi.fn();
const router = { refresh: vi.fn() };

vi.mock('@/modules/hide/services/actions', () => ({ restorePerson: (id: string) => restorePerson(id) }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const RICHARD = '00000000-0000-4000-8000-0000000000aa';

describe('UndoNote', () => {
  beforeEach(() => {
    restorePerson.mockReset();
    router.refresh.mockReset();
    window.sessionStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('Undo: shows "[name] is hidden. Undo" after a hide, then goes after 8 seconds', () => {
    vi.useFakeTimers();
    render(<UndoNote />);
    expect(screen.queryByRole('status')).toBeNull();
    act(() => saveUndoNote({ personId: RICHARD, name: 'Richard Reyes', until: Date.now() + 8000 }));
    expect(screen.getByRole('status').textContent).toBe('Richard Reyes is hidden.Undo');
    act(() => vi.advanceTimersByTime(7900));
    expect(screen.queryByRole('status')).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the note on a fresh page load within the 8 seconds', () => {
    window.sessionStorage.setItem('mygeneology:undo-hide', JSON.stringify({ personId: RICHARD, name: 'Richard Reyes', until: Date.now() + 5000 }));
    render(<UndoNote />);
    expect(screen.getByRole('status').textContent).toContain('Richard Reyes is hidden.');
  });

  it('Undo restores: restores the person, reads the page again and tells open lists', async () => {
    restorePerson.mockResolvedValue({ kind: 'done' });
    const changed = vi.fn();
    window.addEventListener(RECORD_CHANGED, changed);
    render(<UndoNote />);
    act(() => saveUndoNote({ personId: RICHARD, name: 'Richard Reyes', until: Date.now() + 8000 }));
    changed.mockReset();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(restorePerson).toHaveBeenCalledWith(RICHARD);
    expect(changed).toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
    expect(readUndoNote(Date.now())).toBeUndefined();
    window.removeEventListener(RECORD_CHANGED, changed);
  });

  it.each([
    ['failed', "We couldn't restore Richard Reyes. Restore from Hidden people."],
    ['offline', 'MyGeneology is resting, so Richard Reyes is still hidden. Restore from Hidden people later.'],
  ] as const)('says the person is still hidden when Undo is %s', async (kind, message) => {
    restorePerson.mockResolvedValue({ kind });
    render(<UndoNote />);
    act(() => saveUndoNote({ personId: RICHARD, name: 'Richard Reyes', until: Date.now() + 8000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(router.refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
