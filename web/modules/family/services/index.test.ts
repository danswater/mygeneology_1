import { describe, expect, it } from 'vitest';
import { kindOptions, linkedKin, youngParentMessage } from '@/modules/family/services';

describe('youngParentMessage', () => {
  it.each([
    [10, "Paolo would be 10 at Pia's birth. Check both birth years, or keep the link."],
    [0, "Paolo would be under 1 at Pia's birth. Check both birth years, or keep the link."],
    [-3, 'Paolo was born after Pia. Check both birth years, or keep the link.'],
  ])('names age %i', (age, expected) => {
    expect(youngParentMessage('Paolo', 'Pia', age)).toBe(expected);
  });
});

describe('kindOptions and linkedKin', () => {
  it('offers parent kinds for parents and children, statuses for spouses', () => {
    expect(kindOptions('child').map((o) => o.value)).toEqual(['biological', 'adoptive', 'step']);
    expect(kindOptions('spouse').map((o) => o.value)).toEqual(['current', 'former']);
  });

  it('leaves out siblings, which have no link', () => {
    const family = [
      { id: 'a', firstName: 'Ana', displayName: 'Ana', sex: 'female', relation: 'spouse', kind: 'former', linkId: 'l1' },
      { id: 'b', firstName: 'Mia', displayName: 'Mia', sex: 'female', relation: 'sibling', kind: 'half' },
    ] as const;
    expect(linkedKin([...family]).map((k) => k.id)).toEqual(['a']);
  });
});
