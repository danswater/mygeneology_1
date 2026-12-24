'use client';

import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { colors, fontSize, radii, sizes, space } from '@/app/tokens.stylex';
import { Icon } from '@/components/Icon';

type MenuButtonProps = {
  isAdmin: boolean;
  signOut: () => Promise<void>;
  tabStyle: stylex.StyleXStyles;
};

// DESIGN.md allows the bottom sheet's dimmed backdrop but gives it no colour
// token, and no colour token stays dark in both modes, so the scrim is here.
const BACKDROP = 'rgba(0, 0, 0, 0.4)';

const styles = stylex.create({
  backdrop: {
    alignItems: 'flex-end',
    backgroundColor: BACKDROP,
    display: 'flex',
    inset: 0,
    justifyContent: 'center',
    position: 'fixed',
    zIndex: 30,
  },
  sheet: {
    backgroundColor: colors.card,
    borderStartEndRadius: radii.md,
    borderStartStartRadius: radii.md,
    maxWidth: sizes.column,
    padding: space.md,
    width: '100%',
  },
  item: {
    alignItems: 'center',
    backgroundColor: { default: 'transparent', ':hover': colors.hover },
    borderRadius: radii.sm,
    borderWidth: 0,
    color: colors.ink,
    cursor: 'pointer',
    display: 'flex',
    fontFamily: 'inherit',
    fontSize: fontSize.body,
    gap: space.sm,
    minHeight: sizes.sheetItem,
    paddingInline: space.xs,
    textAlign: 'start',
    textDecoration: 'none',
    width: '100%',
    outlineColor: colors.primary,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
});

/** The Menu tab and its bottom sheet. */
export function MenuButton({ isAdmin, signOut, tabStyle }: MenuButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => setIsOpen(false);
  const handleBackdrop = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  return (
    <>
      <button type="button" onClick={handleOpen} aria-haspopup="dialog" aria-expanded={isOpen} {...stylex.props(tabStyle)}>
        <Icon name="menu" size={24} />
        Menu
      </button>
      {isOpen ? (
        <div onClick={handleBackdrop} {...stylex.props(styles.backdrop)}>
          <div role="dialog" aria-modal="true" aria-label="Menu" {...stylex.props(styles.sheet)}>
            {isAdmin ? (
              <Link href="/people/new" onClick={handleClose} {...stylex.props(styles.item)}>
                <Icon name="plus" />
                Add a person
              </Link>
            ) : null}
            {isAdmin ? (
              <Link href="/hidden" onClick={handleClose} {...stylex.props(styles.item)}>
                <Icon name="eye" />
                Hidden people
              </Link>
            ) : null}
            {isAdmin ? (
              <Link href="/activity" onClick={handleClose} {...stylex.props(styles.item)}>
                <Icon name="chart" />
                Activity
              </Link>
            ) : null}
            {/* Signing out drops what this tab kept, such as the last search. */}
            <form action={signOut} onSubmit={() => window.sessionStorage.clear()}>
              <button type="submit" {...stylex.props(styles.item)}>
                <Icon name="out" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
