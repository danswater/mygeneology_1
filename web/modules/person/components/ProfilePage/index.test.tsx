import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProfilePage } from '@/modules/person/components/ProfilePage';
import type { Person } from '@/modules/person/services';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/modules/hide/services/actions', () => ({ hidePerson: vi.fn(), restorePerson: vi.fn() }));

const LOCK = 'Full birth date is private while living';

// Each person as the API shapes it for that viewer (AD-3).
const LOLA_FOR_PETER: Person = {
  id: '00000000-0000-4000-8000-000000000001',
  firstName: 'Remedios',
  nickname: 'Lola Medy',
  sex: 'female',
  birth: { year: 1941, about: false },
  effectiveLiving: true,
  address: { city: 'Tagbilaran', country: 'Philippines' },
  family: [],
};
const ANDO_FOR_PETER: Person = {
  id: '00000000-0000-4000-8000-000000000002',
  firstName: 'Ando',
  sex: 'male',
  birth: { year: 1915, month: 5, day: 3, about: false },
  death: { year: 1990, month: 1, day: 20, about: false },
  effectiveLiving: false,
  address: { city: 'Loay', country: 'Philippines' },
  family: [],
};
const PETER_FOR_PETER: Person = {
  id: '00000000-0000-4000-8000-000000000003',
  firstName: 'Peter',
  sex: 'male',
  birth: { year: 1998, month: 3, day: 12, about: false },
  effectiveLiving: true,
  isViewer: true,
  address: { line: '14 Mabini St', city: 'Tagbilaran', country: 'Philippines' },
  family: [],
};
const LOLA_FOR_ADMIN: Person = {
  ...LOLA_FOR_PETER,
  birth: { year: 1941, month: 6, day: 14, about: false },
  livingStatus: 'living',
  address: { line: '7 Gallares St', city: 'Tagbilaran', country: 'Philippines' },
};
const ANA_FOR_PETER: Person = { id: '00000000-0000-4000-8000-000000000004', firstName: 'Ana', sex: 'female', effectiveLiving: true, family: [] };

describe('ProfilePage for a relative', () => {
  it('INV-1, INV-7: shows a living person the birth year, the lock line and the city only', () => {
    render(<ProfilePage person={LOLA_FOR_PETER} isAdmin={false} />);
    expect(screen.getByText('Born 1941')).toBeTruthy();
    expect(screen.getByText(LOCK)).toBeTruthy();
    expect(screen.getByText('Lives in Tagbilaran, Philippines')).toBeTruthy();
  });

  it('Relative profile actions: shows no Edit, no Invite and no Living badge', () => {
    render(<ProfilePage person={LOLA_FOR_PETER} isAdmin={false} />);
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Invite')).toBeNull();
    expect(screen.queryByText('Living')).toBeNull();
    expect(screen.queryByText('This is you')).toBeNull();
  });

  it('E01-REQ-29: shows a deceased person both full dates, "Lived in" and no lock line', () => {
    render(<ProfilePage person={ANDO_FOR_PETER} isAdmin={false} />);
    expect(screen.getByText('Born 3 May 1915')).toBeTruthy();
    expect(screen.getByText('Died 20 January 1990')).toBeTruthy();
    expect(screen.getByText('Lived in Loay, Philippines')).toBeTruthy();
    expect(screen.queryByText(LOCK)).toBeNull();
  });

  it('E01-REQ-28, This is you: shows the relative their own full date and street, with no lock line', () => {
    render(<ProfilePage person={PETER_FOR_PETER} isAdmin={false} />);
    expect(screen.getByText('This is you')).toBeTruthy();
    expect(screen.getByText('Born 12 March 1998')).toBeTruthy();
    expect(screen.getByText('14 Mabini St')).toBeTruthy();
    expect(screen.queryByText(LOCK)).toBeNull();
  });

  it('E01-REQ-31: leaves out the About card when nothing is recorded', () => {
    render(<ProfilePage person={ANA_FOR_PETER} isAdmin={false} />);
    expect(screen.queryByText('About')).toBeNull();
    expect(screen.queryByText(/Lives in/)).toBeNull();
  });
});

describe('ProfilePage for the admin', () => {
  it('E01-REQ-30: shows Lola the full birth date, the full street address and the Living badge', () => {
    render(<ProfilePage person={LOLA_FOR_ADMIN} isAdmin />);
    expect(screen.getByText('Born 14 June 1941')).toBeTruthy();
    expect(screen.getByText('Lives in Tagbilaran, Philippines')).toBeTruthy();
    expect(screen.getByText('7 Gallares St')).toBeTruthy();
    expect(screen.getByText('Living')).toBeTruthy();
    expect(screen.queryByText(LOCK)).toBeNull();
  });

  it('Living people only: offers Invite on a living person, beside Edit, with no lock line', () => {
    render(<ProfilePage person={{ ...LOLA_FOR_PETER, livingStatus: 'living' }} isAdmin />);
    expect(screen.getByText('Invite').closest('a')?.getAttribute('href')).toBe(`/people/${LOLA_FOR_PETER.id}/invite`);
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.getByText('Living')).toBeTruthy();
    expect(screen.queryByText(LOCK)).toBeNull();
  });

  it('Living people only: offers no Invite on a deceased person', () => {
    render(<ProfilePage person={{ ...ANDO_FOR_PETER, livingStatus: 'deceased' }} isAdmin />);
    expect(screen.queryByText('Invite')).toBeNull();
    expect(screen.getByText('Deceased')).toBeTruthy();
  });

  it('Hide: offers the admin Hide on a profile, and a relative never', () => {
    const { unmount } = render(<ProfilePage person={LOLA_FOR_ADMIN} isAdmin />);
    expect(screen.getByRole('button', { name: 'Hide Remedios from the family record' })).toBeTruthy();
    unmount();
    render(<ProfilePage person={LOLA_FOR_PETER} isAdmin={false} />);
    expect(screen.queryByRole('button', { name: /Hide/ })).toBeNull();
  });
});
