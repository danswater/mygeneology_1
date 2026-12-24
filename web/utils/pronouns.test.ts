import { describe, expect, it } from 'vitest';
import { capitalize, pronouns } from './pronouns';

describe('pronouns', () => {
  it.each([
    ['male', 'he', 'him', 'his'],
    ['female', 'she', 'her', 'her'],
    ['unknown', 'they', 'them', 'their'],
  ] as const)('%s reads %s, %s, %s', (sex, subject, object, possessive) => {
    expect(pronouns(sex)).toEqual({ subject, object, possessive });
  });

  it('capitalizes the first letter only', () => {
    expect(capitalize('they')).toBe('They');
    expect(capitalize('')).toBe('');
  });
});
