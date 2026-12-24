import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, sizes, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';
import { LocalDate } from '@/components/LocalDate';
import type { HiddenPerson } from '@/modules/hide/services';
import { RestoreButton } from './RestoreButton';

type HiddenPeoplePageProps = { people: HiddenPerson[] };

const styles = stylex.create({
  intro: { color: colors.inkMuted, marginBlock: 0 },
  list: { listStyle: 'none', margin: 0, padding: 0 },
  row: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderBlockEndColor: colors.hairline,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: sizes.hairline,
    display: 'flex',
    gap: space.sm,
    minHeight: '64px',
    paddingBlock: space.xs,
    paddingInline: space.md,
  },
  who: { flexGrow: 1 },
  name: { display: 'block', fontWeight: fontWeight.strong },
  detail: { color: colors.inkMuted, display: 'block', fontSize: fontSize.small },
  lock: { alignItems: 'center', color: colors.inkMuted, display: 'flex', fontSize: fontSize.caption, gap: space.xxs, paddingBlock: space.xs, paddingInline: space.md },
});

/** Menu › Hidden people (admin): every hidden person, each with Restore (E01-REQ-22, E01-REQ-24, E01-REQ-25). */
export function HiddenPeoplePage({ people }: HiddenPeoplePageProps) {
  return (
    <>
      <Card title="Hidden people">
        <p {...stylex.props(styles.intro)}>Hidden people and their family links don&rsquo;t show to anyone until you restore them.</p>
      </Card>
      {people.length === 0 ? (
        <CenteredMessage title="Nobody is hidden">
          Hiding a person takes them and their family links off every profile and out of search. They appear here so you can restore them.
        </CenteredMessage>
      ) : (
        <>
          <ul aria-label="Hidden people" {...stylex.props(styles.list)}>
            {people.map((person) => (
              <li key={person.id} {...stylex.props(styles.row)}>
                <Avatar person={avatarPerson(person)} alt="" size="row" />
                <span {...stylex.props(styles.who)}>
                  <span {...stylex.props(styles.name)}>{person.name}</span>
                  <span {...stylex.props(styles.detail)}>
                    {person.birthYear ? `Born ${person.birthYear} · ` : ''}hidden <LocalDate iso={person.hiddenAt} />
                  </span>
                </span>
                <RestoreButton personId={person.id} name={person.name} />
              </li>
            ))}
          </ul>
          <p {...stylex.props(styles.lock)}>
            <Icon name="lock" size={14} />A restored relative needs a new invitation to sign in.
          </p>
        </>
      )}
    </>
  );
}

// Helpers

/** Two initials from the full name: its first and last words (DESIGN.md, Avatar). */
function avatarPerson(person: HiddenPerson): { id: string; firstName: string; lastName?: string } {
  const words = person.name.trim().split(/\s+/);
  return { id: person.id, firstName: words[0] ?? '', lastName: words.length > 1 ? words[words.length - 1] : undefined };
}
