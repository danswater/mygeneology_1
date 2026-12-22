import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, radii, sizes } from '@/app/tokens.stylex';
import { avatarColor, initials } from '@/utils';

type AvatarProps = {
  person: { id: string; firstName: string; lastName?: string };
  /** Signed photo link, if the person has a photo. */
  photoUrl?: string;
  alt: string;
  /** profile: 96 px round; row: 48 px round; tile: a square that fills a kin tile. */
  size?: 'profile' | 'row' | 'tile';
  sx?: stylex.StyleXStyles;
};

// DESIGN.md asks for white initials in both modes on a colour from the
// person's id, and has no white token that stays white in dark mode, so the
// avatar palette and its text colour live here. White passes on each colour.
const INITIALS_TEXT = '#FFFFFF';

const styles = stylex.create({
  avatar: {
    alignItems: 'center',
    borderRadius: radii.full,
    color: INITIALS_TEXT,
    display: 'grid',
    flexShrink: 0,
    fontWeight: fontWeight.strong,
    justifyItems: 'center',
    objectFit: 'cover',
    overflow: 'hidden',
  },
  profile: {
    borderColor: colors.card,
    borderStyle: 'solid',
    borderWidth: sizes.avatarRing,
    fontSize: fontSize.number,
    height: sizes.avatarProfile,
    width: sizes.avatarProfile,
  },
  row: { fontSize: fontSize.body, height: sizes.avatarRow, width: sizes.avatarRow },
  // DESIGN.md, Kin tile: a square photo or initials with the card radius.
  tile: {
    aspectRatio: '1',
    borderColor: colors.hairline,
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    boxSizing: 'border-box',
    fontSize: fontSize.number,
    width: '100%',
  },
});

const SIZES = { profile: styles.profile, row: styles.row, tile: styles.tile };

// One entry per index avatarColor returns (AVATAR_COLOR_COUNT).
const palette = stylex.create({
  0: { backgroundColor: '#2F6F8F' },
  1: { backgroundColor: '#8B5E3C' },
  2: { backgroundColor: '#4F7D3A' },
  3: { backgroundColor: '#9A4D6B' },
  4: { backgroundColor: '#7A6A2F' },
  5: { backgroundColor: '#3E5C76' },
  6: { backgroundColor: '#2F5D50' },
  7: { backgroundColor: '#7D3C3C' },
  8: { backgroundColor: '#5A4E8C' },
  9: { backgroundColor: '#555555' },
});

/** A round photo, or two initials on the person's own colour. */
export function Avatar({ person, photoUrl, alt, size = 'profile', sx }: AvatarProps) {
  const sizeStyle = SIZES[size];
  if (photoUrl) {
    // Signed links expire after an hour, so they skip Next.js image caching.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt={alt} {...stylex.props(styles.avatar, sizeStyle, sx)} />;
  }
  const color = palette[avatarColor(person.id) as keyof typeof palette];
  return (
    <div role="img" aria-label={alt} {...stylex.props(styles.avatar, sizeStyle, color, sx)}>
      {initials(person.firstName, person.lastName)}
    </div>
  );
}
