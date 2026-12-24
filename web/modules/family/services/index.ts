import type { components } from '@/lib/api';

type Kin = components['schemas']['Kin'];

export type ParentKind = components['schemas']['ParentKind'];
export type SpouseStatus = components['schemas']['SpouseStatus'];
export type FoundPerson = components['schemas']['SearchResult'];

/** What the admin may add from the Link family screen: a parent, a spouse or a child of the person. */
export type LinkRelation = 'parent' | 'spouse' | 'child';

/** A parent link's kind or a spouse link's status. */
export type LinkKind = ParentKind | SpouseStatus;

export type NewLink = {
  personId: string;
  relation: LinkRelation;
  otherId: string;
  kind: LinkKind;
  acknowledgeWarnings: boolean;
};

export type LinkResult =
  | { kind: 'saved' }
  | { kind: 'refused'; code: string; message: string }
  | { kind: 'youngParent'; parentId: string; age: number }
  | { kind: 'offline' }
  | { kind: 'notFound' };

/** A name lookup's reply; refused means the API no longer knows the viewer, such as a removed relative. */
export type FindResult = { kind: 'found'; people: FoundPerson[] } | { kind: 'offline' } | { kind: 'refused' } | { kind: 'failed' };

/** A banner to show after a link call: what happened, in the family's words. */
export type Outcome = LinkResult | { kind: 'linked'; name: string } | { kind: 'removed'; name: string };

/** Fewer letters than this list nobody in the family picker. */
export const MIN_PICKER_LETTERS = 2;

export const RELATION_OPTIONS: { value: LinkRelation; label: string }[] = [
  { value: 'parent', label: 'Parent' },
  { value: 'spouse', label: 'Spouse' },
  { value: 'child', label: 'Child' },
];

const PARENT_KINDS: { value: ParentKind; label: string }[] = [
  { value: 'biological', label: 'Biological' },
  { value: 'adoptive', label: 'Adoptive' },
  { value: 'step', label: 'Step' },
];

const SPOUSE_STATUSES: { value: SpouseStatus; label: string }[] = [
  { value: 'current', label: 'Current' },
  { value: 'former', label: 'Former' },
];

/** The types a link of this relation may have: biological, adoptive or step; or current or former. */
export function kindOptions(relation: LinkRelation | Kin['relation']): { value: LinkKind; label: string }[] {
  return relation === 'spouse' ? SPOUSE_STATUSES : PARENT_KINDS;
}

/** The type a new link starts with. */
export function defaultKind(relation: LinkRelation): LinkKind {
  return relation === 'spouse' ? 'current' : 'biological';
}

/** Kin the admin can change or remove here: parents, spouses and children. Siblings come from parents. */
export function linkedKin(family: Kin[]): (Kin & { linkId: string; relation: LinkRelation })[] {
  return family.filter((k): k is Kin & { linkId: string; relation: LinkRelation } => k.relation !== 'sibling' && Boolean(k.linkId));
}

/** The young-parent warning: the parent's age at the child's birth, in plain words (E01-REQ-19). */
export function youngParentMessage(parentName: string, childName: string, age: number): string {
  if (age < 0) {
    return `${parentName} was born after ${childName}. Check both birth years, or keep the link.`;
  }
  const ageText = age < 1 ? 'under 1' : String(age);
  return `${parentName} would be ${ageText} at ${childName}'s birth. Check both birth years, or keep the link.`;
}
