import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchPage } from '@/modules/search/components/SearchPage';
import { RECORD_CHANGED } from '@/modules/hide/services';

const findPeople = vi.fn();
const refresh = vi.fn();

vi.mock('@/modules/family/services/actions', () => ({ findPeople: (name: string) => findPeople(name) }));
// The real router is one object for the page's life.
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const LOLA = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Remedios Cruz Reyes',
  firstName: 'Remedios',
  lastName: 'Reyes',
  nickname: 'Lola Medy',
  birthYear: 1941,
};

function type(value: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search people by name' }), { target: { value } });
}

describe('SearchPage', () => {
  beforeEach(() => {
    findPeople.mockReset();
    refresh.mockReset();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/search');
  });

  it('As you type: nothing after one letter, results from the second', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [LOLA] });
    render(<SearchPage />);
    type('L');
    expect(findPeople).not.toHaveBeenCalled();
    expect(screen.queryByRole('list')).toBeNull();
    type('Lo');
    expect(await screen.findByRole('list', { name: 'Matching people' })).toBeTruthy();
    expect(findPeople).toHaveBeenCalledWith('Lo');
    // The name stays out of the address (review decision, 2026-12-24).
    expect(window.location.search).toBe('');
  });

  it('E01-REQ-41, Nickname in row, Birth year in row: name · nickname, "Born 1941", linked to the profile', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [LOLA] });
    render(<SearchPage />);
    type('Lola');
    const row = await screen.findByRole('link', { name: /Remedios Cruz Reyes/ });
    expect(row.textContent).toContain('Remedios Cruz Reyes · Lola Medy');
    expect(row.textContent).toContain('Born 1941');
    expect(row.getAttribute('href')).toBe(`/people/${LOLA.id}`);
    expect(screen.getByRole('status').textContent).toBe('1 person matches “Lola”');
  });

  it('leaves out the nickname and birth year when there are none', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [{ id: 'x', name: 'Mia Reyes', firstName: 'Mia' }] });
    render(<SearchPage />);
    type('Mia');
    const row = await screen.findByRole('link', { name: /Mia Reyes/ });
    expect(row.textContent).not.toContain('·');
    expect(row.textContent).not.toContain('Born');
  });

  it('E01-REQ-42, Nickname hint: says nobody matches and suggests a nickname', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [] });
    render(<SearchPage />);
    type('Lolo Pepe');
    expect(await screen.findByText('Nobody matches “Lolo Pepe”')).toBeTruthy();
    expect(screen.getByText('Try a first name, last name or nickname.')).toBeTruthy();
  });

  it('keeps only the newest reply', async () => {
    let slow: (value: unknown) => void = () => {};
    findPeople.mockImplementationOnce(() => new Promise((resolve) => (slow = resolve)));
    findPeople.mockResolvedValueOnce({ kind: 'found', people: [] });
    render(<SearchPage />);
    type('Lo');
    type('Lol');
    expect(await screen.findByText('Nobody matches “Lol”')).toBeTruthy();
    await act(async () => slow({ kind: 'found', people: [LOLA] }));
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('comes back to the name the tab kept and looks again after a hide or restore', async () => {
    window.sessionStorage.setItem('mygeneology:search-name', 'Lola');
    findPeople.mockResolvedValue({ kind: 'found', people: [LOLA] });
    render(<SearchPage />);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'Lola');
    await waitFor(() => expect(findPeople).toHaveBeenCalledTimes(1));
    findPeople.mockResolvedValue({ kind: 'found', people: [] });
    act(() => window.dispatchEvent(new Event(RECORD_CHANGED)));
    expect(await screen.findByText('Nobody matches “Lola”')).toBeTruthy();
  });

  it('a viewer refused mid-search gets the page read again, which shows Not available', async () => {
    findPeople.mockResolvedValue({ kind: 'refused' });
    render(<SearchPage />);
    type('Lola');
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.queryByText('We couldn\'t look that name up')).toBeNull();
  });
});
