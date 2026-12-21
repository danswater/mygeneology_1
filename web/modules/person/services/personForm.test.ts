import { describe, expect, it } from 'vitest';
import { EMPTY_PERSON_FORM, fromPerson, readPersonForm, toPersonInput } from '@/modules/person/services/personForm';

describe('toPersonInput', () => {
  it('leaves empty fields out and keeps sex unknown', () => {
    expect(toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Remedios' })).toEqual({
      firstName: 'Remedios',
      sex: 'unknown',
      livingStatus: 'unknown',
    });
  });

  it('sends a year-only date with no month or day', () => {
    const input = toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Remedios', birthYear: '1941', birthAbout: true });
    expect(input.birth).toEqual({ year: 1941, about: true });
  });

  it('sends a full date apart', () => {
    const input = toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Richard', birthYear: '1969', birthMonth: '2', birthDay: '2' });
    expect(input.birth).toEqual({ year: 1969, month: 2, day: 2, about: false });
  });

  it('sends a day without a year so the API can name the missing year', () => {
    const input = toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Ana', birthDay: '12' });
    expect(input.birth).toEqual({ year: 0, day: 12, about: false });
  });

  it('adds acknowledgeWarnings only when keeping on after a warning', () => {
    expect(toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Richard' }, true).acknowledgeWarnings).toBe(true);
    expect(toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Richard' })).not.toHaveProperty('acknowledgeWarnings');
  });

  it('sends the address parts that are filled', () => {
    const input = toPersonInput({ ...EMPTY_PERSON_FORM, firstName: 'Remedios', city: 'Tagbilaran', country: 'Philippines' });
    expect(input.address).toEqual({ city: 'Tagbilaran', country: 'Philippines' });
  });
});

describe('readPersonForm and fromPerson', () => {
  it('reads the form fields by name', () => {
    const form = new FormData();
    form.set('firstName', '  Remedios ');
    form.set('sex', 'female');
    form.set('birthYear', '1941');
    form.set('birthAbout', 'on');
    form.set('livingStatus', 'living');
    const values = readPersonForm(form);
    expect(values).toMatchObject({ firstName: 'Remedios', sex: 'female', birthYear: '1941', birthAbout: true, livingStatus: 'living' });
  });

  it('falls back to unknown for a sex value it does not know', () => {
    const form = new FormData();
    form.set('sex', 'other');
    expect(readPersonForm(form).sex).toBe('unknown');
  });

  it('round-trips a person through the form', () => {
    const person = {
      id: '00000000-0000-4000-8000-000000000001',
      firstName: 'Remedios',
      middleName: 'Cruz',
      lastName: 'Reyes',
      nickname: 'Lola Medy',
      sex: 'female' as const,
      birth: { year: 1941, about: true },
      livingStatus: 'living' as const,
      address: { line: 'Purok 3', city: 'Tagbilaran', country: 'Philippines' },
      family: [],
    };
    const input = toPersonInput(fromPerson(person));
    expect(input).toEqual({
      firstName: 'Remedios',
      middleName: 'Cruz',
      lastName: 'Reyes',
      nickname: 'Lola Medy',
      sex: 'female',
      birth: { year: 1941, about: true },
      livingStatus: 'living',
      address: { line: 'Purok 3', city: 'Tagbilaran', country: 'Philippines' },
    });
  });
});
