import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HiddenPeoplePage } from '@/modules/hide/components/HiddenPeoplePage';
import { readUndoNote, RECORD_CHANGED, saveUndoNote } from '@/modules/hide/services';

const restorePerson = vi.fn();

vi.mock('@/modules/hide/services/actions', () => ({ restorePerson: (id: string) => restorePerson(id) }));

const RICHARD = { id: 'd', name: 'Richard Reyes', birthYear: 1969, hiddenAt: '2026-12-11T03:00:00Z' };

describe('HiddenPeoplePage', () => {
  const changed = vi.fn();
  beforeEach(() => {
    restorePerson.mockReset();
    changed.mockReset();
    window.sessionStorage.clear();
    window.addEventListener(RECORD_CHANGED, changed);
  });
  afterEach(() => window.removeEventListener(RECORD_CHANGED, changed));

  it('Hidden people page: lists each hidden person with name, birth year and Restore', () => {
    render(<HiddenPeoplePage people={[RICHARD]} />);
    const row = screen.getByRole('listitem');
    expect(row.textContent).toContain('Richard Reyes');
    expect(row.textContent).toContain('Born 1969 · hidden');
    expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy();
    expect(screen.getByText('A restored relative needs a new invitation to sign in.')).toBeTruthy();
    expect(row.querySelector('[role="img"]')?.textContent).toBe('RR');
    // A hidden person's page is not available, so the row opens nothing.
    expect(row.querySelector('a')).toBeNull();
  });

  it('E01-REQ-24: Restore shows the person again and drops their Undo note', async () => {
    restorePerson.mockResolvedValue({ kind: 'done' });
    saveUndoNote({ personId: RICHARD.id, name: RICHARD.name, until: Date.now() + 8000 });
    changed.mockReset();
    render(<HiddenPeoplePage people={[RICHARD]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(restorePerson).toHaveBeenCalledWith(RICHARD.id);
    expect(readUndoNote(Date.now())).toBeUndefined();
  });

  it("keeps another person's Undo note", async () => {
    restorePerson.mockResolvedValue({ kind: 'done' });
    saveUndoNote({ personId: 'other', name: 'Mia Reyes', until: Date.now() + 8000 });
    render(<HiddenPeoplePage people={[RICHARD]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(restorePerson).toHaveBeenCalled());
    await waitFor(() => expect(readUndoNote(Date.now())).toMatchObject({ personId: 'other' }));
  });

  it.each([
    ['failed', 'Try again.'],
    ['offline', 'MyGeneology is resting.'],
  ] as const)('a %s restore says so and keeps the person listed', async (kind, message) => {
    restorePerson.mockResolvedValue({ kind });
    render(<HiddenPeoplePage people={[RICHARD]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole('listitem').textContent).toContain('Richard Reyes');
  });

  it('Nobody hidden: says so, with what hiding does', () => {
    render(<HiddenPeoplePage people={[]} />);
    expect(screen.getByRole('heading', { name: 'Nobody is hidden' })).toBeTruthy();
    expect(screen.getByText(/takes them and their family links off every profile and out of search/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
  });
});
