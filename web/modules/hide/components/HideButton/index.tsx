'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Icon } from '@/components/Icon';
import type { components } from '@/lib/api';
import { hideQuestion } from '@/modules/hide/services';
import { pronouns } from '@/utils';
import { useHide } from './useHide';

type HideButtonProps = { person: Pick<components['schemas']['Person'], 'id' | 'firstName' | 'sex'>; name: string };

const styles = stylex.create({
  hint: { alignItems: 'center', color: colors.inkMuted, display: 'flex', fontSize: fontSize.caption, gap: space.xxs, justifyContent: 'center', marginBlockEnd: 0, marginBlockStart: space.xs },
});

/**
 * Hide on a profile (admin): asks first, then goes back to the previous
 * screen, where a "[name] is hidden. Undo" note shows for 8 seconds
 * (E01-REQ-22; Design, Confirm before hiding and Undo).
 */
export function HideButton({ person, name }: HideButtonProps) {
  const { isAsking, isBusy, problem, ask, cancel, hide } = useHide(person, name);
  const question = hideQuestion(name, pronouns(person.sex));

  return (
    <Card>
      {problem ? <Banner tone="refusal">{problem}</Banner> : null}
      <Button variant="danger" onClick={ask}>
        Hide {person.firstName} from the family record
      </Button>
      <p {...stylex.props(styles.hint)}>
        <Icon name="lock" size={14} />
        Hidden people can be restored from Menu › Hidden people
      </p>
      {isAsking ? (
        <ConfirmSheet title={question.title} confirmLabel="Hide" pendingLabel="Hiding…" isPending={isBusy} onConfirm={hide} onCancel={cancel}>
          {question.body}
        </ConfirmSheet>
      ) : null}
    </Card>
  );
}
