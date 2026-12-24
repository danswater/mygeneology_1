import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { FoundPerson } from '@/modules/family/services';
import { hasEnoughLetters, useNameLookup } from '@/modules/family/services/useNameLookup';
import { RECORD_CHANGED } from '@/modules/hide/services';
import { readSearchName, saveSearchName, subscribeSearchName } from '@/modules/search/services';

type SearchState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'found'; people: FoundPerson[] } | { kind: 'offline' } | { kind: 'failed' };

/**
 * The Search page's lookup: from the second letter as the viewer types,
 * newest reply only (Design, As you type). The tab keeps the name, so Back
 * returns to the same results; it looks again when a person is hidden or
 * restored. A viewer the API refuses mid-search, such as a relative removed
 * while the page is open, gets the page read again, which shows Not available
 * and signs them out.
 */
export function useSearch() {
  const router = useRouter();
  const query = useSyncExternalStore(subscribeSearchName, readSearchName, () => '');
  // The latest reply, and the name it answers.
  const [answer, setAnswer] = useState<{ name: string; state: SearchState }>();
  const { lookup, cancel } = useNameLookup();

  const run = useCallback(
    async (value: string) => {
      if (!hasEnoughLetters(value)) {
        cancel();
        return;
      }
      const reply = await lookup(value);
      if (!reply) {
        return;
      }
      if (reply.kind === 'refused') {
        router.refresh();
        return;
      }
      setAnswer({ name: value, state: reply.kind === 'found' ? { kind: 'found', people: reply.people } : reply });
    },
    [cancel, lookup, router],
  );

  const search = (value: string) => {
    saveSearchName(value);
    void run(value);
  };

  // Looks the kept name up once the page shows, as when the viewer comes back.
  useEffect(() => {
    const timer = window.setTimeout(() => void run(readSearchName()), 0);
    return () => window.clearTimeout(timer);
  }, [run]);

  useEffect(() => {
    const again = () => void run(readSearchName());
    window.addEventListener(RECORD_CHANGED, again);
    return () => window.removeEventListener(RECORD_CHANGED, again);
  }, [run]);

  return { query, state: stateFor(query, answer), search };
}

// Helpers

/** Idle under two letters; loading until a reply answers the name typed. */
function stateFor(query: string, answer: { name: string; state: SearchState } | undefined): SearchState {
  if (!hasEnoughLetters(query)) {
    return { kind: 'idle' };
  }
  if (answer?.name !== query) {
    return { kind: 'loading' };
  }
  return answer.state;
}
