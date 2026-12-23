import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FamilyPicker } from '@/modules/family/components/FamilyPicker';

const findPeople = vi.fn();

vi.mock('@/modules/family/services/actions', () => ({ findPeople: (name: string) => findPeople(name) }));

const RICHARD = '00000000-0000-4000-8000-000000000001';
const GRACE = { id: '00000000-0000-4000-8000-000000000005', name: 'Grace Lim', firstName: 'Grace', lastName: 'Lim', birthYear: 1975 };

describe('FamilyPicker', () => {
  beforeEach(() => {
    findPeople.mockReset();
  });

  it('lists nobody for one letter and lists matches from the second', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [GRACE] });
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} onChoose={vi.fn()} onOffline={vi.fn()} />);
    await user.type(screen.getByLabelText('Person'), 'G');
    expect(findPeople).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: 'Matching people' })).toBeNull();
    await user.type(screen.getByLabelText('Person'), 'r');
    expect(findPeople).toHaveBeenCalledWith('Gr');
    expect(await screen.findByRole('button', { name: /Grace Lim/ })).toBeTruthy();
    expect(screen.getByText('Born 1975')).toBeTruthy();
  });

  it('never lists the person being linked', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [{ id: RICHARD, name: 'Richard Santos', firstName: 'Richard', lastName: 'Santos' }, GRACE] });
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} onChoose={vi.fn()} onOffline={vi.fn()} />);
    await user.type(screen.getByLabelText('Person'), 'an');
    await screen.findByRole('button', { name: /Grace Lim/ });
    expect(screen.queryByRole('button', { name: /Richard Santos/ })).toBeNull();
  });

  it('chooses a person', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [GRACE] });
    const onChoose = vi.fn();
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} onChoose={onChoose} onOffline={vi.fn()} />);
    await user.type(screen.getByLabelText('Person'), 'Gr');
    await user.click(await screen.findByRole('button', { name: /Grace Lim/ }));
    expect(onChoose).toHaveBeenCalledWith(GRACE);
  });

  it('says when nobody matches', async () => {
    findPeople.mockResolvedValue({ kind: 'found', people: [] });
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} onChoose={vi.fn()} onOffline={vi.fn()} />);
    await user.type(screen.getByLabelText('Person'), 'Zz');
    expect(await screen.findByText('Nobody matches “Zz”')).toBeTruthy();
  });

  it('shows the chosen person with Change', async () => {
    const onChoose = vi.fn();
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} chosen={GRACE} onChoose={onChoose} onOffline={vi.fn()} />);
    expect(screen.getByText('Grace Lim')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Change' }));
    expect(onChoose).toHaveBeenCalledWith(undefined);
  });

  it('ends the search with a message when the lookup fails', async () => {
    findPeople.mockResolvedValueOnce({ kind: 'failed' });
    findPeople.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    render(<FamilyPicker personId={RICHARD} onChoose={vi.fn()} onOffline={vi.fn()} />);
    await user.type(screen.getByLabelText('Person'), 'Gr');
    expect(await screen.findByText('We couldn’t look that name up. Try again.')).toBeTruthy();
    await user.type(screen.getByLabelText('Person'), 'a');
    expect(await screen.findByText('We couldn’t look that name up. Try again.')).toBeTruthy();
    expect(screen.queryByText(/Nobody matches/)).toBeNull();
  });
});
