import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import type { DuplicateMatch } from '@/modules/person/services/actions';

type DuplicateBannerProps = { matches: DuplicateMatch[]; onKeepAdding: () => void };

const PRONOUNS: Record<DuplicateMatch['sex'], string> = { male: 'his', female: 'her', unknown: 'their' };

const styles = stylex.create({
  link: { color: 'inherit', fontWeight: fontWeight.strong, textDecoration: 'underline' },
  keep: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    color: colors.warn,
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontSize: fontSize.small,
    fontWeight: fontWeight.strong,
    padding: 0,
    textDecoration: 'underline',
  },
});

/** Warns about a possible duplicate; the admin may open the match or keep adding (E01-REQ-13, AD-17). */
export function DuplicateBanner({ matches, onKeepAdding }: DuplicateBannerProps) {
  const [first] = matches;
  if (!first) {
    return null;
  }
  return (
    <Banner tone="warning">
      <b>Possible duplicate:</b> {first.name}, born {first.birthYear}, is already in the family record.{' '}
      <Link href={`/people/${first.id}`} {...stylex.props(styles.link)}>
        Open {PRONOUNS[first.sex]} profile
      </Link>{' '}
      or{' '}
      <button type="button" onClick={onKeepAdding} {...stylex.props(styles.keep)}>
        keep adding
      </button>
      .
    </Banner>
  );
}
