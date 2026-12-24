'use client';

import * as stylex from '@stylexjs/stylex';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';
import { clearUndoNote, readUndoNote, RECORD_CHANGED, type UndoNote as Note } from '@/modules/hide/services';
import { restorePerson } from '@/modules/hide/services/actions';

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
  const router = useRouter();
  const [note, setNote] = useState<Note>();
  const [problem, setProblem] = useState<string>();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const show = () => {
      setProblem(undefined);
      setNote(readUndoNote(Date.now()));
    };
    show();
    window.addEventListener(RECORD_CHANGED, show);
    return () => window.removeEventListener(RECORD_CHANGED, show);
  }, []);

  useEffect(() => {
    if (!note) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      clearUndoNote();
      setNote(undefined);
    }, Math.max(note.until - Date.now(), 0));
    return () => window.clearTimeout(timer);
  }, [note]);

  const handleUndo = () => {
    if (!note) {
      return;
    }
    startTransition(async () => {
      const result = await restorePerson(note.personId);
      clearUndoNote();
      setNote(undefined);
      if (result.kind === 'done') {
        window.dispatchEvent(new Event(RECORD_CHANGED));
        router.refresh();
        return;
      }
      // Still hidden: say so, so the admin does not take the hide as undone.
      setProblem(
        result.kind === 'offline'
          ? `MyGeneology is resting, so ${note.name} is still hidden. Restore from Hidden people later.`
          : `We couldn't restore ${note.name}. Restore from Hidden people.`,
      );
    });
  };

  if (problem) {
    return (
      <div role="alert" {...stylex.props(styles.note)}>
        <span {...stylex.props(styles.text)}>{problem}</span>
        <button type="button" onClick={() => setProblem(undefined)} {...stylex.props(styles.undo)}>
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
      <button type="button" onClick={handleUndo} disabled={isPending} {...stylex.props(styles.undo)}>
        Undo
      </button>
    </div>
  );
}
