import * as stylex from '@stylexjs/stylex';
import { colors, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import type { components } from '@/lib/api';
import type { Access } from '@/modules/access/services';
import { fullName } from '@/utils';
import { AccessCard } from './AccessCard';
import { InviteForm } from './InviteForm';

type InvitePageProps = {
  person: Pick<components['schemas']['Person'], 'id' | 'firstName' | 'middleName' | 'lastName' | 'sex'>;
  access: Access;
};

const LANDS = { male: "He'll land on his", female: "She'll land on her", unknown: "They'll land on their" };

const styles = stylex.create({
  intro: { color: colors.inkMuted, marginBlockStart: 0, marginBlockEnd: space.md },
});

/** Invite and access (admin): send or resend an invitation, and see access (E01-REQ-04 to E01-REQ-06). */
export function InvitePage({ person, access }: InvitePageProps) {
  return (
    <>
      <Card title={`Invite ${fullName(person)}`}>
        <p {...stylex.props(styles.intro)}>
          {person.firstName} gets an email with a sign-in link. {LANDS[person.sex]} own profile.
        </p>
        <InviteForm personId={person.id} firstName={person.firstName} savedEmail={access.email} />
      </Card>
      <AccessCard person={person} access={access} />
    </>
  );
}
