import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight, lineHeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';
import type { components } from '@/lib/api';
import { kinLabel } from '@/utils';

type KinTileProps = { kin: components['schemas']['Kin'] };

const styles = stylex.create({
  tile: {
    borderRadius: radii.md,
    color: colors.ink,
    display: 'block',
    textDecoration: 'none',
    outlineColor: colors.primary,
    outlineOffset: sizes.focusOffset,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
  name: {
    display: 'block',
    fontSize: fontSize.small,
    fontWeight: fontWeight.strong,
    lineHeight: lineHeight.small,
    marginBlockStart: space.xxs,
    overflowWrap: 'anywhere',
  },
  label: { color: colors.inkMuted, display: 'block', fontSize: fontSize.caption, lineHeight: lineHeight.caption },
});

/** A square photo or initials, the name the family uses, and the relationship; opens that person (DESIGN.md, Kin tile; E01-REQ-21). */
export function KinTile({ kin }: KinTileProps) {
  const label = kinLabel(kin);
  return (
    <Link href={`/people/${kin.id}`} aria-label={`${kin.displayName}, ${label}`} {...stylex.props(styles.tile)}>
      <Avatar person={{ id: kin.id, firstName: kin.firstName, lastName: kin.lastName }} photoUrl={kin.photo?.thumb} alt={kin.displayName} size="tile" />
      <span {...stylex.props(styles.name)}>{kin.displayName}</span>
      <span {...stylex.props(styles.label)}>{label}</span>
    </Link>
  );
}
