import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Icon } from '@/components/Icon';
import { MenuButton } from './MenuButton';

type PageShellProps = {
  children: React.ReactNode;
  isAdmin: boolean;
  signOut: () => Promise<void>;
  /** A note that outlasts moves between pages, such as Undo after a Hide. */
  notice?: React.ReactNode;
};

const styles = stylex.create({
  root: {
    backgroundColor: colors.surface,
    display: 'flex',
    flexDirection: 'column',
    marginInline: 'auto',
    maxWidth: sizes.column,
    minHeight: '100dvh',
  },
  top: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    display: 'flex',
    gap: space.xs,
    insetBlockStart: 0,
    paddingBlock: space.sm,
    paddingInline: space.sm,
    position: 'sticky',
    zIndex: 10,
  },
  word: {
    alignItems: 'center',
    color: colors.ink,
    display: 'flex',
    flexGrow: 1,
    fontSize: fontSize.body,
    fontWeight: fontWeight.name,
    gap: space.xs,
    textDecoration: 'none',
  },
  mark: { backgroundColor: colors.primary, borderRadius: radii.sm, height: space.md, width: space.md },
  iconLink: {
    alignItems: 'center',
    borderRadius: radii.sm,
    color: colors.ink,
    display: 'flex',
    height: space.touch,
    justifyContent: 'center',
    width: space.touch,
  },
  main: { flexGrow: 1, paddingBlockEnd: space.lg },
  tabs: {
    backgroundColor: colors.card,
    borderBlockStartColor: colors.hairline,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: sizes.hairline,
    display: 'flex',
    insetBlockEnd: 0,
    position: 'sticky',
    // Above the page's notes, so the Menu sheet that opens from here covers them.
    zIndex: 25,
  },
  tab: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
    color: colors.inkMuted,
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexBasis: 0,
    fontFamily: 'inherit',
    fontSize: fontSize.caption,
    gap: space.xxs,
    justifyContent: 'center',
    minHeight: sizes.tabBar,
    textDecoration: 'none',
  },
  disabled: { cursor: 'default', opacity: 0.45 },
  focus: {
    borderRadius: radii.sm,
    outlineColor: colors.primary,
    outlineOffset: sizes.focusOffset,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
});

/** Top bar, page column and bottom tab bar for signed-in pages. */
export function PageShell({ children, isAdmin, signOut, notice }: PageShellProps) {
  return (
    <div {...stylex.props(styles.root)}>
      <header {...stylex.props(styles.top)}>
        <Link href="/" {...stylex.props(styles.word, styles.focus)}>
          <span {...stylex.props(styles.mark)} />
          MyGeneology
        </Link>
        <Link href="/search" aria-label="Search" {...stylex.props(styles.iconLink, styles.focus)}>
          <Icon name="search" size={22} />
        </Link>
      </header>
      <main {...stylex.props(styles.main)}>{children}</main>
      {notice}
      <nav aria-label="Main" {...stylex.props(styles.tabs)}>
        <Link href="/" {...stylex.props(styles.tab, styles.focus)}>
          <Icon name="me" size={24} />
          Me
        </Link>
        <Link href="/search" {...stylex.props(styles.tab, styles.focus)}>
          <Icon name="search" size={24} />
          Search
        </Link>
        <button type="button" disabled title="Comes with the family tree" {...stylex.props(styles.tab, styles.disabled)}>
          <Icon name="tree" size={24} />
          Tree
        </button>
        <MenuButton isAdmin={isAdmin} signOut={signOut} tabStyle={[styles.tab, styles.focus]} />
      </nav>
    </div>
  );
}
