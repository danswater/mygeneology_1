import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, radii, sizes, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';

const styles = stylex.create({
  cover: {
    backgroundColor: colors.cover,
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    height: sizes.cover,
  },
  head: {
    backgroundColor: colors.card,
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    paddingBlockEnd: space.md,
    paddingInline: space.md,
  },
  block: { backgroundColor: colors.hover, borderRadius: radii.sm },
  avatar: {
    borderColor: colors.card,
    borderRadius: radii.full,
    borderStyle: 'solid',
    borderWidth: sizes.avatarRing,
    height: sizes.avatarProfile,
    marginBlockEnd: space.sm,
    marginBlockStart: `calc(${sizes.avatarProfile} / -2)`,
    width: sizes.avatarProfile,
  },
  name: { height: fontSize.name, width: '60%' },
  line: { height: fontSize.body, marginBlockStart: space.sm, width: '40%' },
  label: { height: fontSize.label, marginBlockEnd: space.sm, width: '25%' },
  row: { height: fontSize.body, marginBlockStart: space.sm, width: '70%' },
  tiles: { display: 'grid', gap: space.sm, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  tile: { aspectRatio: '1', borderRadius: radii.md },
});

/** Grey blocks in the shape of the profile header, About and Family, while a person loads. */
export function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div {...stylex.props(styles.cover)} />
      <div {...stylex.props(styles.head)}>
        <div {...stylex.props(styles.block, styles.avatar)} />
        <div {...stylex.props(styles.block, styles.name)} />
        <div {...stylex.props(styles.block, styles.line)} />
      </div>
      <Card>
        <div {...stylex.props(styles.block, styles.label)} />
        <div {...stylex.props(styles.block, styles.row)} />
        <div {...stylex.props(styles.block, styles.row)} />
        <div {...stylex.props(styles.block, styles.row)} />
      </Card>
      <Card>
        <div {...stylex.props(styles.block, styles.label)} />
        <div {...stylex.props(styles.tiles)}>
          <div {...stylex.props(styles.block, styles.tile)} />
          <div {...stylex.props(styles.block, styles.tile)} />
          <div {...stylex.props(styles.block, styles.tile)} />
        </div>
      </Card>
    </div>
  );
}
