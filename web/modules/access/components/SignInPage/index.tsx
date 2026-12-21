import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { requestSignIn } from '@/modules/access/services/actions';
import { FormField, inputStyles } from '@/components/FormField';
import { SubmitButton } from './SubmitButton';

const styles = stylex.create({
  card: { margin: space.md },
  lock: {
    alignItems: 'center',
    color: colors.inkMuted,
    display: 'flex',
    fontSize: fontSize.caption,
    gap: space.xs,
    justifyContent: 'center',
    marginBlockEnd: 0,
    marginBlockStart: space.sm,
  },
});

/** Email entry for a sign-in link (E01-REQ-01). */
export function SignInPage() {
  return (
    <Card sx={styles.card}>
      <form action={requestSignIn}>
        <FormField label="Your email" htmlFor="email">
          <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" {...stylex.props(inputStyles.input)} />
        </FormField>
        <SubmitButton />
        <p {...stylex.props(styles.lock)}>
          <Icon name="lock" size={14} />
          Only invited family can sign in.
        </p>
      </form>
    </Card>
  );
}
