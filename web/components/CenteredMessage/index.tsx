import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, sizes, space } from '@/app/tokens.stylex';

type CenteredMessageProps = { title: string; children: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode };

const styles = stylex.create({
  root: {
    color: colors.inkMuted,
    // Sits about a third of the way down the page; DESIGN.md has no spacing
    // token this large, so the gap is the cover band's height plus spacing.5.
    paddingBlockEnd: space.lg,
    paddingBlockStart: `calc(${sizes.cover} + ${space.lg})`,
    paddingInline: space.lg,
    textAlign: 'center',
  },
  title: { color: colors.ink, fontSize: fontSize.body, fontWeight: fontWeight.strong, marginBlock: space.sm },
  body: { fontSize: fontSize.body, marginBlock: 0 },
  // inline-flex shrinks to the button, centred by the root's textAlign.
  action: { display: 'inline-flex', marginBlockStart: space.md },
});

/** A calm full-page message: offline, not available, prompts. */
export function CenteredMessage({ title, children, icon, action }: CenteredMessageProps) {
  return (
    <div {...stylex.props(styles.root)}>
      {icon}
      <h1 {...stylex.props(styles.title)}>{title}</h1>
      <p {...stylex.props(styles.body)}>{children}</p>
      {action ? <div {...stylex.props(styles.action)}>{action}</div> : null}
    </div>
  );
}
