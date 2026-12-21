import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, lineHeight, radii, space } from '@/app/tokens.stylex';

type Tone = 'refusal' | 'warning' | 'info';

type BannerProps = { tone: Tone; children: React.ReactNode };

const styles = stylex.create({
  banner: {
    borderRadius: radii.sm,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    marginBlockEnd: space.sm,
    padding: space.sm,
  },
  refusal: { backgroundColor: colors.dangerSoft, color: colors.danger },
  warning: { backgroundColor: colors.warnSoft, color: colors.warn },
  info: { backgroundColor: colors.primarySoft, color: colors.primary },
});

const TONES = { refusal: styles.refusal, warning: styles.warning, info: styles.info };

/** A refusal or warning above a form; announced to screen readers. */
export function Banner({ tone, children }: BannerProps) {
  return (
    <div role={tone === 'info' ? 'status' : 'alert'} {...stylex.props(styles.banner, TONES[tone])}>
      {children}
    </div>
  );
}
