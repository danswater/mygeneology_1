import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, letterSpacing, radii, sizes, space } from '@/app/tokens.stylex';

type CardProps = { children: React.ReactNode; title?: string; sx?: stylex.StyleXStyles };

const styles = stylex.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    marginBlock: space.sm,
    marginInline: space.sm,
    padding: space.md,
  },
  title: {
    color: colors.inkMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.label,
    letterSpacing: letterSpacing.label,
    marginBlockEnd: space.sm,
    marginBlockStart: 0,
    textTransform: 'uppercase',
  },
});

/** A hairline card with an optional uppercase section label. */
export function Card({ children, title, sx }: CardProps) {
  return (
    <section {...stylex.props(styles.card, sx)}>
      {title ? <h2 {...stylex.props(styles.title)}>{title}</h2> : null}
      {children}
    </section>
  );
}
