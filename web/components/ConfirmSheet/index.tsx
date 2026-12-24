'use client';

import * as stylex from '@stylexjs/stylex';
import { useEffect, useId, useRef } from 'react';
import { colors, fontSize, fontWeight, lineHeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Button } from '@/components/Button';

type ConfirmSheetProps = {
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// The same dimmed backdrop as the Menu sheet (DESIGN.md, Elevation & Depth).
const BACKDROP = 'rgba(0, 0, 0, 0.4)';

const styles = stylex.create({
  backdrop: {
    alignItems: 'flex-end',
    backgroundColor: BACKDROP,
    display: 'flex',
    inset: 0,
    justifyContent: 'center',
    position: 'fixed',
    zIndex: 40,
  },
  sheet: {
    backgroundColor: colors.card,
    borderStartEndRadius: radii.md,
    borderStartStartRadius: radii.md,
    maxWidth: sizes.column,
    padding: space.md,
    width: '100%',
  },
  title: { fontSize: fontSize.body, fontWeight: fontWeight.strong, lineHeight: lineHeight.body, marginBlock: 0 },
  body: { color: colors.inkMuted, fontSize: fontSize.body, lineHeight: lineHeight.body, marginBlockEnd: space.md, marginBlockStart: space.xs },
  actions: { display: 'flex', gap: space.xs },
});

/**
 * A bottom sheet that asks before a step the admin may regret: Hide and
 * Remove access only (EXPERIENCE.md, Interaction Primitives). Cancel has the
 * focus when it opens; Escape and the backdrop cancel too.
 */
export function ConfirmSheet({ title, children, confirmLabel, pendingLabel, isPending, onConfirm, onCancel }: ConfirmSheetProps) {
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleBackdrop = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !isPending) {
      onCancel();
    }
  };

  useEffect(() => {
    // Cancel is the dialog's first button.
    dialogRef.current?.querySelector('button')?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isPending, onCancel]);

  return (
    <div onClick={handleBackdrop} {...stylex.props(styles.backdrop)}>
      <div ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId} {...stylex.props(styles.sheet)}>
        <h2 id={titleId} {...stylex.props(styles.title)}>
          {title}
        </h2>
        <p id={bodyId} {...stylex.props(styles.body)}>
          {children}
        </p>
        <div {...stylex.props(styles.actions)}>
          <Button variant="secondary" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} isPending={isPending} pendingLabel={pendingLabel}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
