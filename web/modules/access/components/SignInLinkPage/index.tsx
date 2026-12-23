import * as stylex from '@stylexjs/stylex';
import { fontSize, fontWeight, space } from '@/app/tokens.stylex';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { verifySignIn } from '@/modules/access/services/actions';
import { SignInButton } from './SignInButton';

type SignInLinkPageProps = { tokenHash?: string; linkType: 'email' | 'invite'; isExpired: boolean };

const styles = stylex.create({
  card: { margin: space.md, textAlign: 'center' },
  title: { fontSize: fontSize.body, fontWeight: fontWeight.strong, marginBlockStart: 0 },
});

/** The emailed link opens this page; signing in waits for the tap (AD-7). */
export function SignInLinkPage({ tokenHash, linkType, isExpired }: SignInLinkPageProps) {
  if (isExpired || !tokenHash) {
    return (
      <Card sx={styles.card}>
        <h1 {...stylex.props(styles.title)}>This link has expired</h1>
        <p>Sign-in links work once, for an hour. Ask for a new one.</p>
        <ButtonLink href="/sign-in">Email me a new link</ButtonLink>
      </Card>
    );
  }
  return (
    <Card sx={styles.card}>
      <h1 {...stylex.props(styles.title)}>Welcome back</h1>
      <p>Tap the button to finish signing in on this phone.</p>
      <form action={verifySignIn}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={linkType} />
        <SignInButton />
      </form>
    </Card>
  );
}
