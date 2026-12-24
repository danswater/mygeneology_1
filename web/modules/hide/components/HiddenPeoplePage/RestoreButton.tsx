'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize } from '@/app/tokens.stylex';
import { Button } from '@/components/Button';
import { useRestore } from './useRestore';

type RestoreButtonProps = { personId: string; name: string };

const styles = stylex.create({
  button: { flexGrow: 0 },
  problem: { color: colors.danger, fontSize: fontSize.caption, margin: 0 },
});

/** Restores one hidden person; the list then reads again without them (E01-REQ-24). */
export function RestoreButton({ personId, name }: RestoreButtonProps) {
  const { problem, isPending, restore } = useRestore(personId);

  return (
    <span>
      <Button variant="secondary" onClick={restore} isPending={isPending} pendingLabel="Restoring…" title={`Restore ${name}`} sx={styles.button}>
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
