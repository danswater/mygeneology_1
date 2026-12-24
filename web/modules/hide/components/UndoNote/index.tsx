'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';
import { useUndoNote } from './useUndoNote';

const styles = stylex.create({
  note: {
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderRadius: radii.sm,
    color: colors.card,
    display: 'flex',
    fontSize: fontSize.small,
    gap: space.sm,
    insetBlockEnd: `calc(${sizes.tabBar} + ${space.sm})`,
    insetInline: space.sm,
    marginInline: 'auto',
    maxWidth: `calc(${sizes.column} - 2 * ${space.sm})`,
    minHeight: space.touch,
    paddingInline: space.md,
    position: 'fixed',
    zIndex: 20,
  },
  text: { flexGrow: 1 },
  undo: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    color: colors.card,
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontSize: fontSize.small,
    fontWeight: fontWeight.strong,
    minHeight: space.touch,
    paddingInline: space.xs,
    textDecoration: 'underline',
    outlineColor: colors.card,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
});

/**
 * "[name] is hidden. Undo" for 8 seconds after a Hide, on whatever screen the
 * admin went back to; Undo restores the person (Design, Undo and Undo restores).
 * Lives in the signed-in layout, so it outlasts the move back.
 */
export function UndoNote() {
  const { note, problem, isPending, undo, close } = useUndoNote();

  if (problem) {
    return (
      <div role="alert" {...stylex.props(styles.note)}>
        <span {...stylex.props(styles.text)}>{problem}</span>
        <button type="button" onClick={close} {...stylex.props(styles.undo)}>
          Close
        </button>
      </div>
    );
  }
  if (!note) {
    return null;
  }
  return (
    <div role="status" {...stylex.props(styles.note)}>
      <span {...stylex.props(styles.text)}>{note.name} is hidden.</span>
      <button type="button" onClick={undo} disabled={isPending} {...stylex.props(styles.undo)}>
        Undo
      </button>
    </div>
  );
}
