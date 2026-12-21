import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { familyNames } from '@/lib/env';

const styles = stylex.create({
  card: { margin: space.md },
  title: { fontSize: fontSize.body, fontWeight: fontWeight.strong, marginBlockStart: 0 },
  lock: { alignItems: 'center', color: colors.inkMuted, display: 'flex', fontSize: fontSize.caption, gap: space.xs, marginBlockEnd: 0 },
});

/** The same reply for every address (E01-REQ-03, AD-15). */
export function CheckEmailPage() {
  const { adminName } = familyNames();
  return (
    <Card sx={styles.card}>
      <h1 {...stylex.props(styles.title)}>Check your email</h1>
      <p>If this address is invited, a sign-in link is on its way. It can take a minute.</p>
      <p {...stylex.props(styles.lock)}>
        <Icon name="lock" size={14} />
        Not there? Check spam, or ask {adminName} for an invitation.
      </p>
    </Card>
  );
}
