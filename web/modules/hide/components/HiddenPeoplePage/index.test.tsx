import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HiddenPeoplePage } from '@/modules/hide/components/HiddenPeoplePage';

vi.mock('@/modules/hide/services/actions', () => ({ restorePerson: vi.fn() }));

describe('HiddenPeoplePage', () => {
  it('Hidden people page: lists each hidden person with name, birth year and Restore', () => {
    render(<HiddenPeoplePage people={[{ id: 'd', name: 'Richard Reyes', birthYear: 1969, hiddenAt: '2026-12-11T03:00:00Z' }]} />);
    const row = screen.getByRole('listitem');
    expect(row.textContent).toContain('Richard Reyes');
    expect(row.textContent).toContain('Born 1969 · hidden');
    expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy();
    expect(screen.getByText('A restored relative needs a new invitation to sign in.')).toBeTruthy();
    expect(row.querySelector('[role="img"]')?.textContent).toBe('RR');
  });

  it('Nobody hidden: says so, with what hiding does', () => {
    render(<HiddenPeoplePage people={[]} />);
    expect(screen.getByRole('heading', { name: 'Nobody is hidden' })).toBeTruthy();
    expect(screen.getByText(/takes them and their family links off every profile and out of search/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
  });
});
