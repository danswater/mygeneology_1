import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, letterSpacing, radii, sizes, space } from '@/app/tokens.stylex';
import { familyNames } from '@/lib/env';

type SignInLayoutProps = { children: React.ReactNode };

const styles = stylex.create({
  root: { marginInline: 'auto', maxWidth: sizes.column, minHeight: '100dvh' },
  head: { paddingBlockEnd: space.xs, paddingBlockStart: space.touch, paddingInline: space.lg, textAlign: 'center' },
  word: {
    alignItems: 'center',
    color: colors.ink,
    display: 'inline-flex',
    fontSize: fontSize.number,
    fontWeight: fontWeight.name,
    gap: space.xs,
    letterSpacing: letterSpacing.name,
    margin: 0,
  },
  mark: { backgroundColor: colors.primary, borderRadius: radii.sm, height: space.md, width: space.md },
  family: { color: colors.inkMuted, marginBlockEnd: 0 },
});

/** The wordmark and family name above the sign-in pages. */
export function SignInLayout({ children }: SignInLayoutProps) {
  const { familyRecord } = familyNames();
  return (
    <div {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.head)}>
        <p {...stylex.props(styles.word)}>
          <span {...stylex.props(styles.mark)} />
          MyGeneology
        </p>
        <p {...stylex.props(styles.family)}>{familyRecord}</p>
      </div>
      {children}
    </div>
  );
}
