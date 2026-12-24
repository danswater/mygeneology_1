'use client';

import * as stylex from '@stylexjs/stylex';
import { useState, useTransition } from 'react';
import { colors, fontSize } from '@/app/tokens.stylex';
import { Button } from '@/components/Button';
import { RECORD_CHANGED } from '@/modules/hide/services';
import { restorePerson } from '@/modules/hide/services/actions';

type RestoreButtonProps = { personId: string; name: string };

const styles = stylex.create({
  button: { flexGrow: 0 },
  problem: { color: colors.danger, fontSize: fontSize.caption, margin: 0 },
});

/** Restores one hidden person; the list then reads again without them (E01-REQ-24). */
export function RestoreButton({ personId, name }: RestoreButtonProps) {
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const handleRestore = () => {
    setProblem(undefined);
    startTransition(async () => {
      const result = await restorePerson(personId);
      if (result.kind === 'done') {
        window.dispatchEvent(new Event(RECORD_CHANGED));
        return;
      }
      setProblem(result.kind === 'offline' ? 'MyGeneology is resting.' : 'Try again.');
    });
  };

  return (
    <span>
      <Button variant="secondary" onClick={handleRestore} isPending={isPending} pendingLabel="Restoring…" title={`Restore ${name}`} sx={styles.button}>
        Restore
      </Button>
      {problem ? (
        <span role="alert" {...stylex.props(styles.problem)}>
          {problem}
        </span>
      ) : null}
    </span>
  );
}
