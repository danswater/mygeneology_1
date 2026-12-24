import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, letterSpacing, lineHeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { AppearedReport } from '@/modules/activity';
import { HideButton } from '@/modules/hide';
import { FamilyCard } from '@/modules/person/components/FamilyCard';
import type { Person } from '@/modules/person/services';
import { formatPartialDate, fullName } from '@/utils';

type ProfilePageProps = { person: Person; isAdmin: boolean };

type AboutRow = { icon: 'cake' | 'dove' | 'pin' | 'person'; text: string; detail?: string; lock?: string };

const SEX_LABELS: Record<Person['sex'], string> = { male: 'Male', female: 'Female', unknown: 'Unknown' };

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
  // The avatar overlaps the cover band by half its height (DESIGN.md, Profile header).
  avatar: { marginBlockEnd: space.sm, marginBlockStart: `calc(${sizes.avatarProfile} / -2)` },
  name: {
    fontSize: fontSize.name,
    fontWeight: fontWeight.name,
    letterSpacing: letterSpacing.name,
    lineHeight: lineHeight.name,
    margin: 0,
  },
  nickname: { color: colors.inkMuted, marginBlockEnd: 0, marginBlockStart: space.xxs },
  badge: {
    borderColor: colors.hairline,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    color: colors.inkMuted,
    display: 'inline-flex',
    fontSize: fontSize.caption,
    marginBlockStart: space.xs,
    paddingBlock: space.xxs,
    paddingInline: space.xs,
  },
  actions: { display: 'flex', gap: space.xs, marginBlockStart: space.md },
  about: { listStyle: 'none', margin: 0, padding: 0 },
  row: { alignItems: 'flex-start', display: 'flex', gap: space.sm, paddingBlock: space.xs },
  rowIcon: { color: colors.inkMuted, marginBlockStart: space.xxs },
  detail: { color: colors.inkMuted, display: 'block', fontSize: fontSize.small },
  lock: { alignItems: 'center', color: colors.inkMuted, display: 'flex', fontSize: fontSize.caption, gap: space.xxs, marginBlockStart: space.xxs },
});

/**
 * Who the person is: header, About list and Family card (E01-REQ-09,
 * E01-REQ-20). The API has already left out what the viewer may not see
 * (AD-3); empty fields are left out with their labels (E01-REQ-31).
 */
export function ProfilePage({ person, isAdmin }: ProfilePageProps) {
  const name = fullName(person);
  const rows = aboutRows(person, isAdmin);
  return (
    <>
      <div {...stylex.props(styles.cover)} />
      <div {...stylex.props(styles.head)}>
        <Avatar person={person} photoUrl={person.photo?.large} alt={name} sx={styles.avatar} />
        <h1 {...stylex.props(styles.name)}>{name}</h1>
        <AppearedReport personId={person.id} />
        {person.nickname ? <p {...stylex.props(styles.nickname)}>&ldquo;{person.nickname}&rdquo;</p> : null}
        {isAdmin ? <span {...stylex.props(styles.badge)}>{person.effectiveLiving ? 'Living' : 'Deceased'}</span> : null}
        {person.isViewer ? <span {...stylex.props(styles.badge)}>This is you</span> : null}
        {isAdmin ? (
          <div {...stylex.props(styles.actions)}>
            <ButtonLink href={`/people/${person.id}/edit`} icon={<Icon name="edit" size={20} />}>
              Edit
            </ButtonLink>
            {person.effectiveLiving ? (
              <ButtonLink href={`/people/${person.id}/invite`} variant="secondary" icon={<Icon name="mail" size={20} />}>
                Invite
              </ButtonLink>
            ) : null}
          </div>
        ) : null}
      </div>
      {rows.length > 0 ? (
        <Card title="About">
          <ul {...stylex.props(styles.about)}>
            {rows.map((row) => (
              <li key={row.text} {...stylex.props(styles.row)}>
                <Icon name={row.icon} sx={styles.rowIcon} />
                <div>
                  <span>{row.text}</span>
                  {row.detail ? <small {...stylex.props(styles.detail)}>{row.detail}</small> : null}
                  {row.lock ? (
                    <small {...stylex.props(styles.lock)}>
                      <Icon name="lock" size={14} />
                      {row.lock}
                    </small>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <FamilyCard personId={person.id} family={person.family} isAdmin={isAdmin} />
      {isAdmin ? <HideButton person={person} name={name} /> : null}
    </>
  );
}

// Helpers

function aboutRows(person: Person, isAdmin: boolean): AboutRow[] {
  const rows: AboutRow[] = [];
  if (person.birth) {
    // Shown for every other living person, so the line never tells whether a full date is recorded.
    const isLimited = !isAdmin && !person.isViewer && person.effectiveLiving;
    rows.push({ icon: 'cake', text: `Born ${formatPartialDate(person.birth)}`, lock: isLimited ? 'Full birth date is private while living' : undefined });
  }
  if (person.death) {
    rows.push({ icon: 'dove', text: `Died ${formatPartialDate(person.death)}` });
  }
  const place = [person.address?.city, person.address?.country].filter(Boolean).join(', ');
  if (place || person.address?.line) {
    const verb = person.effectiveLiving ? 'Lives in' : 'Lived in';
    rows.push({ icon: 'pin', text: place ? `${verb} ${place}` : verb, detail: person.address?.line });
  }
  if (isAdmin) {
    rows.push({ icon: 'person', text: `Sex: ${SEX_LABELS[person.sex]}` });
  }
  return rows;
}
