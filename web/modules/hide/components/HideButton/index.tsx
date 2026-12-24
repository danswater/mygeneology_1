'use client';

import * as stylex from '@stylexjs/stylex';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { colors, fontSize, space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { Icon } from '@/components/Icon';
import { hidePerson } from '@/modules/hide/services/actions';
import { hideQuestion, saveUndoNote, UNDO_MS } from '@/modules/hide/services';
import { pronouns } from '@/utils';

type HideButtonProps = { person: { id: string; firstName: string; sex: 'male' | 'female' | 'unknown' }; name: string };

const styles = stylex.create({
  hint: { alignItems: 'center', color: colors.inkMuted, display: 'flex', fontSize: fontSize.caption, gap: space.xxs, justifyContent: 'center', marginBlockEnd: 0, marginBlockStart: space.xs },
});

/**
 * Hide on a profile (admin): asks first, then goes back to the previous
 * screen, where a "[name] is hidden. Undo" note shows for 8 seconds
 * (E01-REQ-22; Design, Confirm before hiding and Undo).
 */
export function HideButton({ person, name }: HideButtonProps) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const question = hideQuestion(name, pronouns(person.sex));

  const handleAsk = () => {
    setProblem(undefined);
    setIsAsking(true);
  };
  const handleCancel = () => setIsAsking(false);
  const handleHide = () => {
    startTransition(async () => {
      const result = await hidePerson(person.id);
      if (result.kind !== 'done') {
        setIsAsking(false);
        setProblem(result.kind === 'offline' ? 'MyGeneology is resting. Try again in a few minutes.' : `We couldn't hide ${person.firstName}. Try again.`);
        return;
      }
      saveUndoNote({ personId: person.id, name, until: Date.now() + UNDO_MS });
      goBack(router, person.id);
    });
  };

  return (
    <Card>
      {problem ? <Banner tone="refusal">{problem}</Banner> : null}
      <Button variant="danger" onClick={handleAsk}>
        Hide {person.firstName} from the family record
      </Button>
      <p {...stylex.props(styles.hint)}>
        <Icon name="lock" size={14} />
        Hidden people can be restored from Menu › Hidden people
      </p>
      {isAsking ? (
        <ConfirmSheet title={question.title} confirmLabel="Hide" pendingLabel="Hiding…" isPending={isPending} onConfirm={handleHide} onCancel={handleCancel}>
          {question.body}
        </ConfirmSheet>
      ) : null}
    </Card>
  );
}

// Helpers

/**
 * Back to the previous screen, read again so the hidden person is gone from
 * it. With no previous screen in MyGeneology, or when that screen is one of
 * the hidden person's own (Edit, Invite and access, Link family), the
 * viewer's own profile.
 */
function goBack(router: ReturnType<typeof useRouter>, personId: string): void {
  const home = () => router.replace('/');
  if (window.history.length <= 1) {
    home();
    return;
  }
  window.addEventListener(
    'popstate',
    () =>
      window.setTimeout(() => {
        if (window.location.pathname.startsWith(`/people/${personId}`)) {
          home();
          return;
        }
        // The previous screen comes back from the router's cache, so read it again.
        router.refresh();
      }, 0),
    { once: true },
  );
  router.back();
}
