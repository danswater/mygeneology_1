import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findPeople } from '@/modules/family/services/actions';
import { type FoundPerson, MIN_PICKER_LETTERS } from '@/modules/family/services';
import { RECORD_CHANGED } from '@/modules/hide/services';

type SearchState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'found'; people: FoundPerson[] } | { kind: 'offline' } | { kind: 'failed' };

/**
 * The Search page's lookup: from the second letter as the viewer types,
 * newest reply only (Design, As you type). The name sits in the address as
 * ?q=, so the back button returns to the same results; it looks again when a
 * person is hidden or restored.
 */
export function useSearch() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const latest = useRef(0);
  // The name typed so far, for the effects that look again.
  const queryRef = useRef(query);

  const run = useCallback(async (value: string) => {
    const request = latest.current + 1;
    latest.current = request;
    if (value.trim().length < MIN_PICKER_LETTERS) {
      setState({ kind: 'idle' });
      return;
    }
    setState({ kind: 'loading' });
    const reply = await findPeople(value).catch(() => ({ kind: 'failed' }) as const);
    // A slower, older reply never replaces a newer one.
    if (request === latest.current) {
      setState(reply.kind === 'found' ? { kind: 'found', people: reply.people } : reply);
    }
  }, []);

  const search = (value: string) => {
    setQuery(value);
    queryRef.current = value;
    const url = new URL(window.location.href);
    if (value) {
      url.searchParams.set('q', value);
    } else {
      url.searchParams.delete('q');
    }
    window.history.replaceState(window.history.state, '', url);
    void run(value);
  };

  useEffect(() => {
    void run(queryRef.current);
  }, [run]);

  useEffect(() => {
    const again = () => void run(queryRef.current);
    window.addEventListener(RECORD_CHANGED, again);
    return () => window.removeEventListener(RECORD_CHANGED, again);
  }, [run]);

  return { query, state, search };
}
