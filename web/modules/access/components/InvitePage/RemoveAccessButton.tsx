'use client';

import * as stylex from '@stylexjs/stylex';
import { space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import type { components } from '@/lib/api';
import { capitalize, pronouns } from '@/utils';
import { useRemoveAccess } from './useRemoveAccess';

type RemoveAccessButtonProps = { person: Pick<components['schemas']['Person'], 'id' | 'firstName' | 'sex'> };

const styles = stylex.create({
  root: { marginBlockStart: space.md },
});

/**
 * Remove access (admin): asks first, then the access card reads removed
 * (E01-REQ-08; Design, Confirm before removing and Removed access card).
 */
export function RemoveAccessButton({ person }: RemoveAccessButtonProps) {
  const { isAsking, isPending, problem, ask, cancel, remove } = useRemoveAccess(person);
  const words = pronouns(person.sex);

  return (
    <div {...stylex.props(styles.root)}>
      {problem ? <Banner tone="refusal">{problem}</Banner> : null}
      <Button variant="danger" onClick={ask}>
        Remove access
      </Button>
      {isAsking ? (
        <ConfirmSheet
          title={`Remove ${person.firstName}'s access?`}
          confirmLabel="Remove"
          pendingLabel="Removing…"
          isPending={isPending}
          onConfirm={remove}
          onCancel={cancel}
        >
          {`${capitalize(words.subject)} won't be able to open MyGeneology. ${capitalize(words.possessive)} profile stays.`}
        </ConfirmSheet>
      ) : null}
    </div>
  );
}
