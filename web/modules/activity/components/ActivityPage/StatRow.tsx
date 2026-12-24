import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';

type StatRowProps = {
  label: string;
  /** The muted goal line under the label. */
  goal: string;
  value: string;
  /** How full the progress bar is, from 0 to 1. */
  fill: number;
  /** A second muted line, such as why there is no value yet. */
  note?: string;
};

// DESIGN.md's progress bar is 8 px high; no size token holds it.
const BAR_HEIGHT = '8px';

const styles = stylex.create({
  // The hairline sits under the label and number, above the bar (mockup, Activity).
  row: {
    alignItems: 'baseline',
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    display: 'flex',
    gap: space.sm,
    justifyContent: 'space-between',
    paddingBlock: space.sm,
  },
  label: { color: colors.ink, fontSize: fontSize.body },
  small: { color: colors.inkMuted, display: 'block', fontSize: fontSize.caption },
  value: {
    color: colors.ink,
    fontSize: fontSize.number,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: fontWeight.number,
    whiteSpace: 'nowrap',
  },
  bar: {
    backgroundColor: colors.hairline,
    borderRadius: radii.full,
    height: BAR_HEIGHT,
    marginBlockStart: space.xs,
    overflow: 'hidden',
  },
  fill: (width: string) => ({
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    height: '100%',
    width,
  }),
});

/** One Activity measure: label, goal line, large number and a progress bar toward the Passable band. */
export function StatRow({ label, goal, value, fill, note }: StatRowProps) {
  const percent = Math.round(Math.min(Math.max(fill, 0), 1) * 100);
  return (
    <div>
      <div {...stylex.props(styles.row)}>
        <div>
          <span {...stylex.props(styles.label)}>{label}</span>
          <small {...stylex.props(styles.small)}>{goal}</small>
          {note ? <small {...stylex.props(styles.small)}>{note}</small> : null}
        </div>
        <b {...stylex.props(styles.value)}>{value}</b>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} {...stylex.props(styles.bar)}>
        <div {...stylex.props(styles.fill(`${percent}%`))} />
      </div>
    </div>
  );
}
