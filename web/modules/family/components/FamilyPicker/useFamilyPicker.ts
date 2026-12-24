import { useState } from 'react';
import type { FoundPerson } from '@/modules/family/services';
import { hasEnoughLetters, useNameLookup } from '@/modules/family/services/useNameLookup';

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
  const { lookup, cancel } = useNameLookup();

  const search = async (value: string) => {
    setQuery(value);
    setHasFailed(false);
    if (!hasEnoughLetters(value)) {
      cancel();
      setResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const reply = await lookup(value);
    if (!reply) {
      return;
    }
    setIsSearching(false);
    if (reply.kind === 'offline') {
      onOffline();
      return;
    }
    if (reply.kind !== 'found') {
      setResults([]);
      setHasFailed(true);
      return;
    }
    setResults(reply.people.filter((person) => person.id !== personId));
  };
  const clear = () => {
    cancel();
    setQuery('');
    setResults([]);
    setIsSearching(false);
    setHasFailed(false);
  };

  const showNone = hasEnoughLetters(query) && !isSearching && !hasFailed && results.length === 0;
  return { query, results, hasFailed, showNone, search, clear };
}
