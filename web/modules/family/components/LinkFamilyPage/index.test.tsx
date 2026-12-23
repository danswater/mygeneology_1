import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api';
import { LinkFamilyPage } from '@/modules/family/components/LinkFamilyPage';

type Person = components['schemas']['Person'];

const addLink = vi.fn();
const changeLink = vi.fn();
const removeLink = vi.fn();
const findPeople = vi.fn();

vi.mock('@/modules/family/services/actions', () => ({
  addLink: (link: unknown) => addLink(link),
  changeLink: (...args: unknown[]) => changeLink(...args),
  removeLink: (...args: unknown[]) => removeLink(...args),
  findPeople: (name: string) => findPeople(name),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const RICHARD: Person = {
  id: id(1),
  firstName: 'Richard',
  lastName: 'Santos',
  sex: 'male',
  family: [
    { id: id(2), firstName: 'Tomas', displayName: 'Tomas', sex: 'male', relation: 'parent', kind: 'biological', linkId: id(102) },
    { id: id(4), firstName: 'Ana', displayName: 'Ana', sex: 'female', relation: 'spouse', kind: 'former', linkId: id(104) },
    { id: id(9), firstName: 'Zoe', displayName: 'Zoe', sex: 'female', relation: 'sibling', kind: 'step' },
  ],
};

const PAOLO = { id: id(20), name: 'Paolo Reyes', firstName: 'Paolo', lastName: 'Reyes', birthYear: 1990 };

async function pickPaolo(user: ReturnType<typeof userEvent.setup>) {
  findPeople.mockResolvedValue({ kind: 'found', people: [PAOLO] });
  await user.type(screen.getByLabelText('Person'), 'Pa');
  await user.click(await screen.findByRole('button', { name: /Paolo Reyes/ }));
}

describe('LinkFamilyPage', () => {
  beforeEach(() => {
    for (const fn of [addLink, changeLink, removeLink, findPeople]) {
      fn.mockReset();
    }
  });

  it('lists parent and spouse links with their type, but not siblings', () => {
    render(<LinkFamilyPage person={RICHARD} />);
    const list = within(screen.getByRole('list', { name: 'Linked family' }));
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('TomasFather'),
      expect.stringContaining('AnaFormer wife'),
    ]);
    expect(screen.getByLabelText('Type for Ana')).toHaveProperty('value', 'former');
  });

  it('changes a spouse link to current and removes a parent link', async () => {
    changeLink.mockResolvedValue({ kind: 'saved' });
    removeLink.mockResolvedValue({ kind: 'saved' });
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    await user.selectOptions(screen.getByLabelText('Type for Ana'), 'current');
    expect(changeLink).toHaveBeenCalledWith('spouse', id(104), 'current');
    const tomas = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('Tomas'));
    await user.click(within(tomas as HTMLElement).getByRole('button', { name: 'Remove' }));
    expect(removeLink).toHaveBeenCalledWith('parent', id(102));
    expect(await screen.findByText('Tomas is no longer linked.')).toBeTruthy();
  });

  it('links a chosen child and disables Link while the call is pending', async () => {
    let finish: (value: unknown) => void = () => {};
    addLink.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    expect(screen.getByRole('button', { name: 'Link' })).toHaveProperty('disabled', true);
    await user.selectOptions(screen.getByLabelText('Relationship'), 'child');
    await pickPaolo(user);
    await user.selectOptions(screen.getByLabelText('Type'), 'adoptive');
    await user.click(screen.getByRole('button', { name: 'Link' }));
    expect(addLink).toHaveBeenCalledWith({ personId: id(1), relation: 'child', otherId: PAOLO.id, kind: 'adoptive', acknowledgeWarnings: false });
    expect(screen.getByRole('button', { name: 'Linking…' })).toHaveProperty('disabled', true);
    expect(screen.getByLabelText('Type for Ana')).toHaveProperty('disabled', true);
    await act(async () => finish({ kind: 'saved' }));
    expect(await screen.findByText('Paolo Reyes is linked.')).toBeTruthy();
  });

  it('shows the refusal banner for an own-ancestor link', async () => {
    addLink.mockResolvedValue({ kind: 'refused', code: 'own_ancestor', message: 'That link would make someone their own ancestor. Check who is the parent and who is the child.' });
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    await pickPaolo(user);
    await user.click(screen.getByRole('button', { name: 'Link' }));
    expect((await screen.findByRole('alert')).textContent).toBe('That link would make someone their own ancestor. Check who is the parent and who is the child.');
  });

  it('warns about a young parent and keeps the link on request', async () => {
    addLink.mockResolvedValueOnce({ kind: 'youngParent', parentId: PAOLO.id, age: 10 });
    addLink.mockResolvedValueOnce({ kind: 'saved' });
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    await pickPaolo(user);
    await user.click(screen.getByRole('button', { name: 'Link' }));
    expect((await screen.findByRole('alert')).textContent).toContain("Paolo Reyes would be 10 at Richard's birth.");
    await user.click(screen.getByRole('button', { name: 'Keep the link' }));
    expect(addLink).toHaveBeenLastCalledWith({ personId: id(1), relation: 'parent', otherId: PAOLO.id, kind: 'biological', acknowledgeWarnings: true });
    expect(await screen.findByText('Paolo Reyes is linked.')).toBeTruthy();
  });

  it('offers spouse types for a spouse', async () => {
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    await user.selectOptions(screen.getByLabelText('Relationship'), 'spouse');
    const options = within(screen.getByLabelText('Type')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Current', 'Former']);
  });

  it.each([
    ['relationship', 'Relationship', 'child'],
    ['type', 'Type', 'step'],
  ])('drops the young-parent warning when the %s changes, so Keep the link cannot send a different link', async (_name, label, value) => {
    addLink.mockResolvedValueOnce({ kind: 'youngParent', parentId: PAOLO.id, age: 10 });
    const user = userEvent.setup();
    render(<LinkFamilyPage person={RICHARD} />);
    await pickPaolo(user);
    await user.click(screen.getByRole('button', { name: 'Link' }));
    expect(await screen.findByRole('button', { name: 'Keep the link' })).toBeTruthy();
    await user.selectOptions(screen.getByLabelText(label, { exact: true }), value);
    expect(screen.queryByRole('button', { name: 'Keep the link' })).toBeNull();
    expect(addLink).toHaveBeenCalledTimes(1);
  });
});
