import { useState, useTransition } from 'react';
import { clearUndoNote, readUndoNote, RECORD_CHANGED } from '@/modules/hide/services';
import { restorePerson } from '@/modules/hide/services/actions';

/**
 * Restores one hidden person from Hidden people (E01-REQ-24). An Undo note
 * still showing for them goes, since they are shown again; open lists look
 * again. A failure says so and changes nothing.
 */
export function useRestore(personId: string) {
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const restore = () => {
    setProblem(undefined);
    startTransition(async () => {
      const result = await restorePerson(personId);
      if (result.kind !== 'done') {
        setProblem(result.kind === 'offline' ? 'MyGeneology is resting.' : 'Try again.');
        return;
      }
      if (readUndoNote(Date.now())?.personId === personId) {
        clearUndoNote();
      }
      window.dispatchEvent(new Event(RECORD_CHANGED));
    });
  };

  return { problem, isPending, restore };
}
