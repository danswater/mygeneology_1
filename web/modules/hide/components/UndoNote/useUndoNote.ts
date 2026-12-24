import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { clearUndoNote, readUndoNote, RECORD_CHANGED, type UndoNote } from '@/modules/hide/services';
import { restorePerson } from '@/modules/hide/services/actions';

/**
 * The Undo note's state: the note saved by the last Hide while it lasts,
 * read again whenever a person is hidden or restored, and Undo, which
 * restores the person or says why it could not.
 */
export function useUndoNote() {
  const router = useRouter();
  const [note, setNote] = useState<UndoNote>();
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const show = () => {
      setProblem(undefined);
      setNote(readUndoNote(Date.now()));
    };
    show();
    window.addEventListener(RECORD_CHANGED, show);
    return () => window.removeEventListener(RECORD_CHANGED, show);
  }, []);

  useEffect(() => {
    if (!note) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      clearUndoNote();
      setNote(undefined);
    }, Math.max(note.until - Date.now(), 0));
    return () => window.clearTimeout(timer);
  }, [note]);

  const undo = () => {
    if (!note) {
      return;
    }
    startTransition(async () => {
      const result = await restorePerson(note.personId);
      clearUndoNote();
      setNote(undefined);
      if (result.kind === 'done') {
        window.dispatchEvent(new Event(RECORD_CHANGED));
        router.refresh();
        return;
      }
      // Still hidden: say so, so the admin does not take the hide as undone.
      setProblem(
        result.kind === 'offline'
          ? `MyGeneology is resting, so ${note.name} is still hidden. Restore from Hidden people later.`
          : `We couldn't restore ${note.name}. Restore from Hidden people.`,
      );
    });
  };
  const close = () => setProblem(undefined);

  return { note, problem, isPending, undo, close };
}
