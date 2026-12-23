import { useRef, useState } from 'react';
import { findPeople } from '@/modules/family/services/actions';
import { type FoundPerson, MIN_PICKER_LETTERS } from '@/modules/family/services';

/**
 * The picker's lookup: asks from the second letter, keeps only the newest
 * reply, never lists the person being linked, and ends the search with a
 * message when the lookup fails.
 */
export function useFamilyPicker(personId: string, onOffline: () => void) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoundPerson[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const latest = useRef(0);

  const search = async (value: string) => {
    setQuery(value);
    setHasFailed(false);
    const request = latest.current + 1;
    latest.current = request;
    if (value.trim().length < MIN_PICKER_LETTERS) {
      setResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const reply = await findPeople(value).catch(() => ({ kind: 'failed' }) as const);
    // A slower, older reply never replaces a newer one.
    if (request !== latest.current) {
      return;
    }
    setIsSearching(false);
    if (reply.kind === 'offline') {
      onOffline();
      return;
    }
    if (reply.kind === 'failed') {
      setResults([]);
      setHasFailed(true);
      return;
    }
    setResults(reply.people.filter((person) => person.id !== personId));
  };
  const clear = () => {
    latest.current += 1;
    setQuery('');
    setResults([]);
    setIsSearching(false);
    setHasFailed(false);
  };

  const hasEnoughLetters = query.trim().length >= MIN_PICKER_LETTERS;
  const showNone = hasEnoughLetters && !isSearching && !hasFailed && results.length === 0;
  return { query, results, hasFailed, showNone, search, clear };
}
