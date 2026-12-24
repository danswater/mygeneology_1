import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';

type PersonRowProps = {
  person: { id: string; firstName: string; lastName?: string; name: string; nickname?: string; birthYear?: number; photo?: { thumb?: string } };
  /** The line under the name; "Born [year]" by default. */
  detail?: React.ReactNode;
  /** A control at the end of the row, such as Restore. A row with one does not open the profile. */
  action?: React.ReactNode;
};

const styles = stylex.create({
  row: {
    alignItems: 'center',
    backgroundColor: { default: colors.card, ':hover': colors.hover },
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    color: colors.ink,
    display: 'flex',
    gap: space.sm,
    minHeight: sizes.personRow,
    paddingBlock: space.xs,
    paddingInline: space.md,
    textDecoration: 'none',
    outlineColor: colors.primary,
    outlineOffset: `calc(-1 * ${sizes.focusRing})`,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
  still: { backgroundColor: colors.card },
  who: { flexGrow: 1 },
  name: { fontWeight: fontWeight.strong },
  nickname: { color: colors.ink },
  detail: { color: colors.inkMuted, display: 'block', fontSize: fontSize.small },
  skeleton: { backgroundColor: colors.hover, borderRadius: radii.sm },
  skeletonAvatar: { borderRadius: radii.full, flexShrink: 0, height: sizes.avatarRow, width: sizes.avatarRow },
  skeletonText: { flexGrow: 1 },
  skeletonName: { height: fontSize.body, marginBlockEnd: space.xxs, width: '60%' },
  skeletonDetail: { height: fontSize.small, width: '30%' },
});

/**
 * One person in a list: photo or initials, the full name with the nickname
 * after a dot, and "Born [year]" below. It opens the profile (E01-REQ-41),
 * unless it ends with an action instead.
 */
export function PersonRow({ person, detail, action }: PersonRowProps) {
  const below = detail ?? (person.birthYear ? `Born ${person.birthYear}` : undefined);
  const content = (
    <>
      <Avatar person={{ id: person.id, firstName: person.firstName, lastName: person.lastName }} photoUrl={person.photo?.thumb} alt="" size="row" />
      <span {...stylex.props(styles.who)}>
        <span {...stylex.props(styles.name)}>{person.name}</span>
        {person.nickname ? <span {...stylex.props(styles.nickname)}> · {person.nickname}</span> : null}
        {below ? <span {...stylex.props(styles.detail)}>{below}</span> : null}
      </span>
    </>
  );

  if (action) {
    return (
      <div {...stylex.props(styles.row, styles.still)}>
        {content}
        {action}
      </div>
    );
  }
  return (
    <Link href={`/people/${person.id}`} {...stylex.props(styles.row)}>
      {content}
    </Link>
  );
}

/** Three grey rows in the shape of PersonRow, while a list loads. */
export function PersonRowSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map((key) => (
        <div key={key} {...stylex.props(styles.row)}>
          <div {...stylex.props(styles.skeleton, styles.skeletonAvatar)} />
          <div {...stylex.props(styles.skeletonText)}>
            <div {...stylex.props(styles.skeleton, styles.skeletonName)} />
            <div {...stylex.props(styles.skeleton, styles.skeletonDetail)} />
          </div>
        </div>
      ))}
    </div>
  );
}
