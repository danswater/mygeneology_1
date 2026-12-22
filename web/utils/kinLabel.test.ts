import { describe, expect, it } from 'vitest';
import { kinLabel, type KinLabelInput } from '@/utils/kinLabel';

type Row = [KinLabelInput['relation'], KinLabelInput['kind'], string, string, string];

// relation, kind, then the label for male, female and unknown sex.
const LABELS: Row[] = [
  ['parent', 'biological', 'Father', 'Mother', 'Parent'],
  ['parent', 'adoptive', 'Adoptive father', 'Adoptive mother', 'Adoptive parent'],
  ['parent', 'step', 'Stepfather', 'Stepmother', 'Step-parent'],
  ['child', 'biological', 'Son', 'Daughter', 'Child'],
  ['child', 'adoptive', 'Adoptive son', 'Adoptive daughter', 'Adoptive child'],
  ['child', 'step', 'Stepson', 'Stepdaughter', 'Stepchild'],
  ['sibling', 'full', 'Brother', 'Sister', 'Sibling'],
  ['sibling', 'half', 'Half-brother', 'Half-sister', 'Half-sibling'],
  ['sibling', 'step', 'Stepbrother', 'Stepsister', 'Step-sibling'],
  ['spouse', 'current', 'Husband', 'Wife', 'Spouse'],
  ['spouse', 'former', 'Former husband', 'Former wife', 'Former spouse'],
];

describe('kinLabel', () => {
  it.each(LABELS)('labels a %s linked as %s', (relation, kind, male, female, unknown) => {
    expect(kinLabel({ relation, kind, sex: 'male' })).toBe(male);
    expect(kinLabel({ relation, kind, sex: 'female' })).toBe(female);
    expect(kinLabel({ relation, kind, sex: 'unknown' })).toBe(unknown);
  });
});
