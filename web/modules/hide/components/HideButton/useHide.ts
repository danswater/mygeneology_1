import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { hidePerson } from '@/modules/hide/services/actions';
import { saveUndoNote, UNDO_MS } from '@/modules/hide/services';

type Router = ReturnType<typeof useRouter>;

/** The browser's Navigation API, where it has one; only the parts used here. */
type NavigationEntries = { currentEntry: { index: number } | null; entries: () => { url: string | null }[] };

/** Pages outside the signed-in screens: going back to one would leave the family record. */
const OUTSIDE_PATHS = ['/sign-in', '/auth', '/offline'];

/**
 * The Hide flow for one person: asks, hides, then goes back with the Undo
 * note. Once the hide is done the sheet stays busy until the screen changes,
 * so a second tap neither hides again nor goes back twice.
 */
export function useHide(person: { id: string; firstName: string }, name: string) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const ask = () => {
    setProblem(undefined);
    setIsAsking(true);
  };
  const cancel = () => setIsAsking(false);
  const hide = () => {
    if (isDone) {
      return;
    }
    startTransition(async () => {
      const result = await hidePerson(person.id);
      if (result.kind !== 'done') {
        setIsAsking(false);
        setProblem(result.kind === 'offline' ? 'MyGeneology is resting. Try again in a few minutes.' : `We couldn't hide ${person.firstName}. Try again.`);
        return;
      }
      setIsDone(true);
      saveUndoNote({ personId: person.id, name, until: Date.now() + UNDO_MS });
      goBack(router, person.id);
    });
  };

  return { isAsking, isBusy: isPending || isDone, problem, ask, cancel, hide };
}

// Helpers

/**
 * Back to the previous screen, read again so the hidden person is gone from
 * it. When that screen is not one of MyGeneology's signed-in screens (another
 * site, Sign in, or none), or is one of the hidden person's own (Edit,
 * Invite and access, Link family), the viewer's own profile instead.
 */
function goBack(router: Router, personId: string): void {
  const previous = previousPath();
  if (!previous || OUTSIDE_PATHS.some((path) => previous.startsWith(path)) || previous.startsWith(`/people/${personId}`)) {
    router.replace('/');
    return;
  }
  window.addEventListener(
    'popstate',
    () =>
      window.setTimeout(() => {
        // The previous screen comes back from the router's cache, so read it again.
        router.refresh();
      }, 0),
    { once: true },
  );
  router.back();
}

/**
 * The path of the previous history entry, when it is one of this site's. The
 * Navigation API lists only this site's entries; without it, undefined.
 */
function previousPath(): string | undefined {
  const navigation = (window as Window & { navigation?: NavigationEntries }).navigation;
  const index = navigation?.currentEntry?.index;
  if (!navigation || index === undefined || index < 1) {
    return undefined;
  }
  const url = navigation.entries()[index - 1]?.url;
  if (!url) {
    return undefined;
  }
  const previous = new URL(url);
  return previous.origin === window.location.origin ? previous.pathname : undefined;
}
