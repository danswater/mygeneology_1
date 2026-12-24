import { useState, useTransition } from 'react';
import { removeAccess } from '@/modules/access/services/actions';

/**
 * Remove access for one relative (E01-REQ-08): asks first; once removed the
 * page reads again and the access card shows removed. A failure closes the
 * sheet and says why, leaving the access as it was.
 */
export function useRemoveAccess(person: { id: string; firstName: string }) {
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const ask = () => {
    setProblem(undefined);
    setIsAsking(true);
  };
  const cancel = () => setIsAsking(false);
  const remove = () => {
    startTransition(async () => {
      const result = await removeAccess(person.id);
      setIsAsking(false);
      if (result.kind === 'offline') {
        setProblem('MyGeneology is resting. Try again in a few minutes.');
      } else if (result.kind === 'failed') {
        setProblem(`We couldn't remove ${person.firstName}'s access. Try again.`);
      }
    });
  };

  return { isAsking, isPending, problem, ask, cancel, remove };
}
