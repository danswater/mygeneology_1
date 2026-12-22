import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api';
import { FamilyCard } from '@/modules/person/components/FamilyCard';

type Kin = components['schemas']['Kin'];

vi.mock('next/link', () => ({
  default: ({ href, children, 'aria-label': label }: { href: string; children: React.ReactNode; 'aria-label'?: string }) => (
    <a href={href} aria-label={label}>
      {children}
    </a>
  ),
}));

const RICHARD = '00000000-0000-4000-8000-000000000001';

const kin = (id: number, displayName: string, sex: Kin['sex'], relation: Kin['relation'], kind: Kin['kind'], firstName = displayName, lastName?: string): Kin => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
  firstName,
  lastName,
  displayName,
  sex,
  relation,
  kind,
});

// Richard's family as the API sends it: grouped and oldest first.
const RICHARD_FAMILY: Kin[] = [
  kin(2, 'Tomas', 'male', 'parent', 'biological'),
  kin(3, 'Carmen', 'female', 'parent', 'step'),
  kin(4, 'Ana', 'female', 'spouse', 'former'),
  kin(5, 'Grace', 'female', 'spouse', 'current'),
  kin(6, 'Peter', 'male', 'child', 'biological'),
  kin(7, 'Mia', 'female', 'child', 'biological'),
  kin(8, 'Nina', 'unknown', 'child', 'adoptive'),
];

describe('FamilyCard', () => {
  it('shows Parents, Spouses and Children in order, leaving out an empty Siblings group', () => {
    render(<FamilyCard personId={RICHARD} family={RICHARD_FAMILY} isAdmin />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Parents', 'Spouses', 'Children']);
    const children = within(screen.getByRole('region', { name: 'Children' }));
    expect(children.getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Peter, Son', 'Mia, Daughter', 'Nina, Adoptive child']);
    const spouses = within(screen.getByRole('region', { name: 'Spouses' }));
    expect(spouses.getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Ana, Former wife', 'Grace, Wife']);
    const parents = within(screen.getByRole('region', { name: 'Parents' }));
    expect(parents.getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Tomas, Father', 'Carmen, Stepmother']);
  });

  it('opens each relative from their tile', () => {
    render(<FamilyCard personId={RICHARD} family={RICHARD_FAMILY} isAdmin />);
    expect(screen.getByRole('link', { name: 'Mia, Daughter' }).getAttribute('href')).toBe('/people/00000000-0000-4000-8000-000000000007');
  });

  it('shows the profile initials and the nickname, or the first name, on a tile', () => {
    render(
      <FamilyCard
        personId={RICHARD}
        family={[kin(9, 'Lola Medy', 'female', 'parent', 'biological', 'Remedios', 'Reyes'), kin(2, 'Tomas', 'male', 'sibling', 'half')]}
        isAdmin
      />,
    );
    const lola = screen.getByRole('link', { name: 'Lola Medy, Mother' });
    // Initials come from first and last name, as on her own profile (2026-12-22, owner).
    expect(within(lola).getByRole('img', { name: 'Lola Medy' }).textContent).toBe('RR');
    expect(lola.textContent).toContain('Lola Medy');
    const tomas = screen.getByRole('link', { name: 'Tomas, Half-brother' });
    expect(within(tomas).getByRole('img', { name: 'Tomas' }).textContent).toBe('T');
  });

  it('shows a photo when the relative has one', () => {
    const withPhoto = { ...kin(2, 'Tomas', 'male', 'parent', 'biological'), photo: { thumb: 'https://storage.example.test/thumb.jpg' } };
    render(<FamilyCard personId={RICHARD} family={[withPhoto]} isAdmin />);
    expect(screen.getByRole('img', { name: 'Tomas' }).getAttribute('src')).toBe('https://storage.example.test/thumb.jpg');
  });

  it('offers the admin Link family when nobody is linked', () => {
    render(<FamilyCard personId={RICHARD} family={[]} isAdmin />);
    expect(screen.getByText('No family linked yet.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Link family' }).getAttribute('href')).toBe(`/people/${RICHARD}/family`);
  });
});
