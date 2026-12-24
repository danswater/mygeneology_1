import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import type { DuplicateMatch } from '@/modules/person/services/actions';
import { pronouns } from '@/utils';

type DuplicateBannerProps = { matches: DuplicateMatch[]; onKeepAdding: () => void };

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

/**
 * Warns about possible duplicates; the admin may open a match, restore a
 * hidden one, or keep adding (E01-REQ-13, AD-17; Decision, Hidden matches marked).
 */
export function DuplicateBanner({ matches, onKeepAdding }: DuplicateBannerProps) {
  if (matches.length === 0) {
    return null;
  }
  return (
    <Banner tone="warning">
      <b>Possible duplicate:</b>{' '}
      {matches.map((match) => (
        <span key={match.id}>
          <MatchSentence match={match} />{' '}
        </span>
      ))}
      Or{' '}
      <button type="button" onClick={onKeepAdding} {...stylex.props(styles.keep)}>
        keep adding
      </button>
      .
    </Banner>
  );
}

// Helpers

function MatchSentence({ match }: { match: DuplicateMatch }) {
  const words = pronouns(match.sex);
  if (match.hidden) {
    return (
      <>
        {match.name}, born {match.birthYear}, is hidden.{' '}
        <Link href="/hidden" {...stylex.props(styles.link)}>
          Restore {words.object} from Hidden people
        </Link>
        .
      </>
    );
  }
  return (
    <>
      {match.name}, born {match.birthYear}, is already in the family record.{' '}
      <Link href={`/people/${match.id}`} {...stylex.props(styles.link)}>
        Open {words.possessive} profile
      </Link>
      .
    </>
  );
}
