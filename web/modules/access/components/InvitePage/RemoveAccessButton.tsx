'use client';

import * as stylex from '@stylexjs/stylex';
import { useState, useTransition } from 'react';
import { space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { removeAccess } from '@/modules/access/services/actions';
import { capitalize, pronouns } from '@/utils';

type RemoveAccessButtonProps = { person: { id: string; firstName: string; sex: 'male' | 'female' | 'unknown' } };

const styles = stylex.create({
  root: { marginBlockStart: space.md },
});

/**
 * Remove access (admin): asks first, then the access card reads removed
 * (E01-REQ-08; Design, Confirm before removing and Removed access card).
 */
export function RemoveAccessButton({ person }: RemoveAccessButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const words = pronouns(person.sex);

  const handleAsk = () => {
    setProblem(undefined);
    setIsAsking(true);
  };
  const handleCancel = () => setIsAsking(false);
  const handleRemove = () => {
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

  return (
    <div {...stylex.props(styles.root)}>
      {problem ? <Banner tone="refusal">{problem}</Banner> : null}
      <Button variant="danger" onClick={handleAsk}>
        Remove access
      </Button>
      {isAsking ? (
        <ConfirmSheet
          title={`Remove ${person.firstName}'s access?`}
          confirmLabel="Remove"
          pendingLabel="Removing…"
          isPending={isPending}
          onConfirm={handleRemove}
          onCancel={handleCancel}
        >
          {`${capitalize(words.subject)} won't be able to open MyGeneology. ${capitalize(words.possessive)} profile stays.`}
        </ConfirmSheet>
      ) : null}
    </div>
  );
}
