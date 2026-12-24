import * as stylex from '@stylexjs/stylex';
import { colors, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import type { components } from '@/lib/api';
import type { Access } from '@/modules/access/services';
import { LocalDate } from '@/components/LocalDate';
import { TimeAgo } from '@/components/TimeAgo';
import { RemoveAccessButton } from './RemoveAccessButton';

type AccessCardProps = { person: Pick<components['schemas']['Person'], 'id' | 'firstName' | 'sex'>; access: Access };

const styles = stylex.create({
  text: { color: colors.inkMuted, margin: 0 },
  email: { marginBlockStart: space.xxs },
});

/**
 * The person's access state: no access, invited, signed in, or removed, with
 * when they last opened MyGeneology, and Remove access while they have it (E01-REQ-08).
 */
export function AccessCard({ person, access }: AccessCardProps) {
  const { firstName } = person;
  const hasAccess = access.status === 'invited' || access.status === 'active';
  return (
    <Card title="Access">
      <p {...stylex.props(styles.text)}>
        {statusLine(firstName, access)}
        {access.lastOpenedAt ? (
          <>
            {' '}
            Last opened MyGeneology <TimeAgo iso={access.lastOpenedAt} />.
          </>
        ) : null}
      </p>
      {access.email && hasAccess ? (
        <p {...stylex.props(styles.text, styles.email)}>
          {access.status === 'active' ? 'Signs in with' : 'Invited as'} {access.email}
          {access.status === 'invited' && access.invitedAt ? (
            <>
              {' '}
              on <LocalDate iso={access.invitedAt} />
            </>
          ) : null}
          .
        </p>
      ) : null}
      {hasAccess ? <RemoveAccessButton person={person} /> : null}
    </Card>
  );
}

// Helpers

function statusLine(firstName: string, access: Access): string {
  if (access.status === 'active') {
    return `${firstName} has signed in and can open MyGeneology.`;
  }
  if (access.status === 'invited') {
    return `${firstName} is invited and hasn't signed in yet.`;
  }
  if (access.status === 'removed') {
    return `${firstName} can't sign in. Invite again to give access.`;
  }
  return `${firstName} can't sign in yet. Send an invitation to give access.`;
}
