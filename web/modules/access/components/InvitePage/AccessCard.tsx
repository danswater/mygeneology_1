import * as stylex from '@stylexjs/stylex';
import { colors, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import type { Access } from '@/modules/access/services';
import { LocalDate } from './LocalDate';

type AccessCardProps = { firstName: string; access: Access };

const styles = stylex.create({
  text: { color: colors.inkMuted, margin: 0 },
  email: { marginBlockStart: space.xxs },
});

/** The person's access state: no access, invited, or signed in. "Last opened" comes with story S5. */
export function AccessCard({ firstName, access }: AccessCardProps) {
  return (
    <Card title="Access">
      <p {...stylex.props(styles.text)}>{statusLine(firstName, access)}</p>
      {access.email ? (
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
  return `${firstName} can't sign in yet. Send an invitation to give access.`;
}
