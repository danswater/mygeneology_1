import type { components } from '@/lib/api';

type Kin = components['schemas']['Kin'];

/** What a label needs: the relative's sex, how they relate, and the link's kind. */
export type KinLabelInput = Pick<Kin, 'sex' | 'relation' | 'kind'>;

// Base words by relation and sex; the neutral word is used for unknown sex (E01-REQ-44, E01-REQ-45).
const BASE: Record<Kin['relation'], Record<Kin['sex'], string>> = {
  parent: { male: 'Father', female: 'Mother', unknown: 'Parent' },
  child: { male: 'Son', female: 'Daughter', unknown: 'Child' },
  sibling: { male: 'Brother', female: 'Sister', unknown: 'Sibling' },
  spouse: { male: 'Husband', female: 'Wife', unknown: 'Spouse' },
};

// Neutral step forms the family writes with a hyphen or as one word (EXPERIENCE.md, Family card).
const NEUTRAL_STEP: Record<Kin['relation'], string> = {
  parent: 'Step-parent',
  child: 'Stepchild',
  sibling: 'Step-sibling',
  spouse: 'Spouse',
};

/**
 * The relationship label on a kin tile, type word first: "Stepmother",
 * "Adoptive father", "Former wife", "Half-sister" (Design, Type word first).
 */
export function kinLabel({ sex, relation, kind }: KinLabelInput): string {
  const base = BASE[relation][sex];
  switch (kind) {
    case 'adoptive':
      return `Adoptive ${base.toLowerCase()}`;
    case 'former':
      return `Former ${base.toLowerCase()}`;
    case 'half':
      return `Half-${base.toLowerCase()}`;
    case 'step':
      return sex === 'unknown' ? NEUTRAL_STEP[relation] : `Step${base.toLowerCase()}`;
    default:
      return base;
  }
}
