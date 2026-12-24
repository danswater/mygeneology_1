import { useCallback, useRef } from 'react';
import { findPeople } from './actions';
import { type FindResult, MIN_PICKER_LETTERS } from './index';

/** Whether a typed name has enough letters to look up. */
export function hasEnoughLetters(value: string): boolean {
  return value.trim().length >= MIN_PICKER_LETTERS;
}

/**
 * Looks names up as the viewer types, for the family picker and Search: only
 * the newest lookup's reply comes back, and an older one gives undefined, so
 * a slower reply never replaces a newer one. cancel drops the lookup in flight.
 */
export function useNameLookup() {
  const latest = useRef(0);

  const lookup = useCallback(async (value: string): Promise<FindResult | undefined> => {
    const request = latest.current + 1;
    latest.current = request;
    let reply: FindResult;
    try {
      reply = await findPeople(value);
    } catch {
      reply = { kind: 'failed' };
    }
    return request === latest.current ? reply : undefined;
  }, []);
  const cancel = useCallback(() => {
    latest.current += 1;
  }, []);

  return { lookup, cancel };
}
