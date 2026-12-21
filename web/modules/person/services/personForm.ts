import type { components } from '@/lib/api';

type Person = components['schemas']['Person'];
type PersonInput = components['schemas']['PersonInput'];
type PartialDate = components['schemas']['PartialDate'];
type Sex = components['schemas']['Sex'];
type LivingStatus = components['schemas']['LivingStatus'];

/** The add and edit form's values, as the inputs hold them. */
export type PersonFormValues = {
  firstName: string;
  middleName: string;
  lastName: string;
  nickname: string;
  sex: Sex;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
  birthAbout: boolean;
  deathYear: string;
  deathMonth: string;
  deathDay: string;
  deathAbout: boolean;
  livingStatus: LivingStatus;
  addressLine: string;
  city: string;
  country: string;
};

export const EMPTY_PERSON_FORM: PersonFormValues = {
  firstName: '',
  middleName: '',
  lastName: '',
  nickname: '',
  sex: 'unknown',
  birthYear: '',
  birthMonth: '',
  birthDay: '',
  birthAbout: false,
  deathYear: '',
  deathMonth: '',
  deathDay: '',
  deathAbout: false,
  livingStatus: 'unknown',
  addressLine: '',
  city: '',
  country: '',
};

const SEXES: readonly Sex[] = ['male', 'female', 'unknown'];
const STATUSES: readonly LivingStatus[] = ['living', 'deceased', 'unknown'];

/** Reads the form's fields; the names match PersonFormValues' keys. */
export function readPersonForm(form: FormData): PersonFormValues {
  const text = (name: keyof PersonFormValues): string => String(form.get(name) ?? '').trim();
  const sex = text('sex') as Sex;
  const status = text('livingStatus') as LivingStatus;
  return {
    firstName: text('firstName'),
    middleName: text('middleName'),
    lastName: text('lastName'),
    nickname: text('nickname'),
    sex: SEXES.includes(sex) ? sex : 'unknown',
    birthYear: text('birthYear'),
    birthMonth: text('birthMonth'),
    birthDay: text('birthDay'),
    birthAbout: form.get('birthAbout') === 'on',
    deathYear: text('deathYear'),
    deathMonth: text('deathMonth'),
    deathDay: text('deathDay'),
    deathAbout: form.get('deathAbout') === 'on',
    livingStatus: STATUSES.includes(status) ? status : 'unknown',
    addressLine: text('addressLine'),
    city: text('city'),
    country: text('country'),
  };
}

/**
 * Turns the form into the API's PersonInput. Empty fields are left out, which
 * clears them on edit. A date with any part filled is sent whole, so the API
 * can name a missing year (E01-REQ-10).
 */
export function toPersonInput(values: PersonFormValues, acknowledgeWarnings = false): PersonInput {
  const input: PersonInput = { firstName: values.firstName, sex: values.sex, livingStatus: values.livingStatus };
  if (values.middleName) input.middleName = values.middleName;
  if (values.lastName) input.lastName = values.lastName;
  if (values.nickname) input.nickname = values.nickname;
  const birth = toDate(values.birthYear, values.birthMonth, values.birthDay, values.birthAbout);
  if (birth) input.birth = birth;
  const death = toDate(values.deathYear, values.deathMonth, values.deathDay, values.deathAbout);
  if (death) input.death = death;
  if (values.addressLine || values.city || values.country) {
    input.address = {};
    if (values.addressLine) input.address.line = values.addressLine;
    if (values.city) input.address.city = values.city;
    if (values.country) input.address.country = values.country;
  }
  if (acknowledgeWarnings) input.acknowledgeWarnings = true;
  return input;
}

/** The form's starting values for an existing person. */
export function fromPerson(person: Person): PersonFormValues {
  return {
    firstName: person.firstName,
    middleName: person.middleName ?? '',
    lastName: person.lastName ?? '',
    nickname: person.nickname ?? '',
    sex: person.sex,
    birthYear: person.birth ? String(person.birth.year) : '',
    birthMonth: person.birth?.month ? String(person.birth.month) : '',
    birthDay: person.birth?.day ? String(person.birth.day) : '',
    birthAbout: person.birth?.about ?? false,
    deathYear: person.death ? String(person.death.year) : '',
    deathMonth: person.death?.month ? String(person.death.month) : '',
    deathDay: person.death?.day ? String(person.death.day) : '',
    deathAbout: person.death?.about ?? false,
    livingStatus: person.livingStatus ?? 'unknown',
    addressLine: person.address?.line ?? '',
    city: person.address?.city ?? '',
    country: person.address?.country ?? '',
  };
}

function toDate(year: string, month: string, day: string, about: boolean): PartialDate | undefined {
  if (!year && !month && !day) {
    return undefined;
  }
  const date: PartialDate = { year: toNumber(year), about };
  if (month) date.month = toNumber(month);
  if (day) date.day = toNumber(day);
  return date;
}

// A non-number becomes 0, which the API refuses with the field's name.
function toNumber(value: string): number {
  const n = Number(value);
  return Number.isInteger(n) ? n : 0;
}
