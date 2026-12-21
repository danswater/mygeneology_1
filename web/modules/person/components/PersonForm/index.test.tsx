import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PersonForm } from '@/modules/person/components/PersonForm';
import { EMPTY_PERSON_FORM } from '@/modules/person/services/personForm';

const savePerson = vi.fn();

vi.mock('@/modules/person/services/actions', () => ({ savePerson: (form: FormData) => savePerson(form) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe('PersonForm', () => {
  beforeEach(() => {
    savePerson.mockReset();
  });

  it('sets the status to deceased when a death year is entered', async () => {
    const user = userEvent.setup();
    render(<PersonForm mode="add" initialValues={{ ...EMPTY_PERSON_FORM, livingStatus: 'living' }} />);
    await user.type(screen.getByLabelText('Death year'), '2020');
    expect(screen.getByLabelText('Living?')).toHaveProperty('value', 'deceased');
  });

  it('defaults sex to Unknown', () => {
    render(<PersonForm mode="add" initialValues={EMPTY_PERSON_FORM} />);
    expect(screen.getByLabelText('Sex')).toHaveProperty('value', 'unknown');
  });

  it('shows the refusal banner and outlines both dates on death before birth', async () => {
    savePerson.mockResolvedValue({
      kind: 'refused',
      code: 'death_before_birth',
      message: 'The death date is before the birth date. Check both dates.',
      fields: ['birth', 'death'],
    });
    const user = userEvent.setup();
    render(<PersonForm mode="add" initialValues={EMPTY_PERSON_FORM} />);
    await user.type(screen.getByLabelText('First name'), 'Tomas');
    await user.type(screen.getByLabelText('Birth year'), '1950');
    await user.type(screen.getByLabelText('Death year'), '1940');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'The death date is before the birth date. Check both dates.');
    expect(screen.getByLabelText('Birth year').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Death year').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('First name').getAttribute('aria-invalid')).toBe('false');
  });

  it('warns about a possible duplicate and resends with keep adding', async () => {
    savePerson.mockResolvedValueOnce({
      kind: 'duplicate',
      matches: [{ id: '00000000-0000-4000-8000-000000000002', name: 'Richard Santos', birthYear: 1969, sex: 'male' }],
    });
    savePerson.mockResolvedValueOnce({ kind: 'notFound' });
    const user = userEvent.setup();
    render(<PersonForm mode="add" initialValues={EMPTY_PERSON_FORM} />);
    await user.type(screen.getByLabelText('First name'), 'Richard');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const banner = await screen.findByRole('alert');
    expect(banner.textContent).toContain('Richard Santos, born 1969, is already in the family record.');
    expect(screen.getByRole('link', { name: 'Open his profile' }).getAttribute('href')).toBe('/people/00000000-0000-4000-8000-000000000002');
    await user.click(screen.getByRole('button', { name: 'keep adding' }));
    const second = savePerson.mock.calls[1]?.[0] as FormData;
    expect(second.get('acknowledgeWarnings')).toBe('true');
    expect(second.get('firstName')).toBe('Richard');
  });

  it('warns about a possible duplicate on edit and resends the edit with keep adding', async () => {
    savePerson.mockResolvedValueOnce({
      kind: 'duplicate',
      matches: [{ id: '00000000-0000-4000-8000-000000000002', name: 'Richard Santos', birthYear: 1969, sex: 'male' }],
    });
    savePerson.mockResolvedValueOnce({ kind: 'notFound' });
    const user = userEvent.setup();
    const personId = '00000000-0000-4000-8000-000000000003';
    render(<PersonForm mode="edit" personId={personId} initialValues={{ ...EMPTY_PERSON_FORM, firstName: 'Ricardo' }} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Richard Santos, born 1969, is already in the family record.');
    await user.click(screen.getByRole('button', { name: 'keep adding' }));
    const second = savePerson.mock.calls[1]?.[0] as FormData;
    expect(second.get('mode')).toBe('edit');
    expect(second.get('personId')).toBe(personId);
    expect(second.get('acknowledgeWarnings')).toBe('true');
  });
});
