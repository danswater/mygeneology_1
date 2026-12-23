'use client';

import * as stylex from '@stylexjs/stylex';
import { useActionState } from 'react';
import { space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button, ButtonLink } from '@/components/Button';
import { FormField, inputStyles } from '@/components/FormField';
import { Icon } from '@/components/Icon';
import { type InviteResult, sendInvitation } from '@/modules/access/services/actions';

type InviteFormProps = { personId: string; firstName: string; savedEmail?: string };

const IDLE: InviteResult = { kind: 'idle' };

const styles = stylex.create({
  actions: { display: 'flex', gap: space.xs },
});

export function InviteForm({ personId, firstName, savedEmail }: InviteFormProps) {
  // Setup
  const [result, action, isPending] = useActionState(sendInvitation, IDLE);

  // Markup
  return (
    <form action={action}>
      <InviteBanner result={result} firstName={firstName} />
      <input type="hidden" name="personId" value={personId} />
      <FormField label={`${firstName}'s email`} htmlFor="invite-email">
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          defaultValue={'email' in result ? result.email : savedEmail}
          aria-invalid={result.kind === 'inUse'}
          {...stylex.props(inputStyles.input, result.kind === 'inUse' && inputStyles.bad)}
        />
      </FormField>
      <div {...stylex.props(styles.actions)}>
        <ButtonLink href={`/people/${personId}`} variant="secondary">
          Cancel
        </ButtonLink>
        <Button type="submit" icon={<Icon name="mail" size={20} />} isPending={isPending} pendingLabel="Sending…">
          {result.kind === 'notSent' ? 'Try again' : 'Send invitation'}
        </Button>
      </div>
    </form>
  );
}

// Helpers

function InviteBanner({ result, firstName }: { result: InviteResult; firstName: string }) {
  switch (result.kind) {
    case 'sent':
      return <Banner tone="info">Invitation sent to {result.email}.</Banner>;
    case 'inUse':
      return <Banner tone="refusal">{result.holderName} already uses this email address. Each relative needs their own.</Banner>;
    case 'notSent':
      return <Banner tone="refusal">We couldn&apos;t send {firstName}&apos;s invitation email. Try again — the email address is saved.</Banner>;
    case 'refused':
      return <Banner tone="refusal">{result.message}</Banner>;
    case 'offline':
      return <Banner tone="refusal">MyGeneology is resting. Try again in a few minutes.</Banner>;
    default:
      return null;
  }
}
