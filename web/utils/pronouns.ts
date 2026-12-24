import type { components } from '@/lib/api';

type Sex = components['schemas']['Sex'];

/** The words confirm sheets use for a person, chosen by sex; "they" when it is unknown (Design, Pronouns by sex). */
export type Pronouns = { subject: string; object: string; possessive: string };

const PRONOUNS: Record<Sex, Pronouns> = {
  male: { subject: 'he', object: 'him', possessive: 'his' },
  female: { subject: 'she', object: 'her', possessive: 'her' },
  unknown: { subject: 'they', object: 'them', possessive: 'their' },
};

export function pronouns(sex: Sex): Pronouns {
  return PRONOUNS[sex];
}

/** The word with its first letter in capitals, to start a sentence. */
export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
