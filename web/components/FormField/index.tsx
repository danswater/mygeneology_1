import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';

type FormFieldProps = {
  label: string;
  /** The input's id; omit for a group of inputs, which then gets a fieldset. */
  htmlFor?: string;
  hint?: React.ReactNode;
  optional?: boolean;
  children: React.ReactNode;
};

export const inputStyles = stylex.create({
  input: {
    backgroundColor: colors.card,
    borderColor: colors.hairline,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    boxSizing: 'border-box',
    color: colors.ink,
    fontFamily: 'inherit',
    fontSize: fontSize.body,
    minHeight: space.touch,
    minWidth: 0,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    width: '100%',
    outlineColor: colors.primary,
    outlineOffset: sizes.focusOffset,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
  bad: { borderColor: colors.danger },
  stacked: { marginBlockStart: space.xs },
});

const styles = stylex.create({
  field: { borderWidth: 0, marginBlockEnd: space.md, marginInline: 0, minWidth: 0, padding: 0 },
  label: { display: 'block', fontSize: fontSize.small, fontWeight: fontWeight.strong, marginBlockEnd: space.xxs, padding: 0 },
  optional: { color: colors.inkMuted, fontWeight: fontWeight.body },
  hint: { color: colors.inkMuted, fontSize: fontSize.caption, marginBlockStart: space.xxs },
});

/** A labelled form field with an optional hint. */
export function FormField({ label, htmlFor, hint, optional, children }: FormFieldProps) {
  const labelText = (
    <>
      {label}
      {optional ? <span {...stylex.props(styles.optional)}> (optional)</span> : null}
    </>
  );
  const hintNode = hint ? <div {...stylex.props(styles.hint)}>{hint}</div> : null;
  if (!htmlFor) {
    return (
      <fieldset {...stylex.props(styles.field)}>
        <legend {...stylex.props(styles.label)}>{labelText}</legend>
        {children}
        {hintNode}
      </fieldset>
    );
  }
  return (
    <div {...stylex.props(styles.field)}>
      <label htmlFor={htmlFor} {...stylex.props(styles.label)}>
        {labelText}
      </label>
      {children}
      {hintNode}
    </div>
  );
}
