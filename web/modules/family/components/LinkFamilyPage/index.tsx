'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { FormField, inputStyles } from '@/components/FormField';
import { OfflinePage } from '@/components/OfflinePage';
import type { components } from '@/lib/api';
import { FamilyPicker } from '@/modules/family/components/FamilyPicker';
import { OutcomeBanner } from '@/modules/family/components/OutcomeBanner';
import { kindOptions, type LinkKind, type LinkRelation, linkedKin, RELATION_OPTIONS } from '@/modules/family/services';
import { fullName, kinLabel } from '@/utils';
import { useLinkFamily } from './useLinkFamily';

type Person = components['schemas']['Person'];

type LinkFamilyPageProps = { person: Person };

const styles = stylex.create({
  subtitle: { color: colors.inkMuted, marginBlockEnd: space.sm, marginBlockStart: 0 },
  list: { listStyle: 'none', margin: 0, padding: 0 },
  row: {
    borderBlockStartColor: colors.hairline,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: { default: '1px', ':first-child': 0 },
    paddingBlock: space.sm,
  },
  who: { alignItems: 'center', display: 'flex', gap: space.sm, marginBlockEnd: space.xs },
  name: { display: 'block', fontWeight: fontWeight.strong },
  label: { color: colors.inkMuted, display: 'block', fontSize: fontSize.small },
  controls: { display: 'flex', gap: space.xs },
  select: { flexGrow: 1 },
  remove: { flexGrow: 0 },
  empty: { color: colors.inkMuted, marginBlock: 0 },
  actions: { display: 'flex', gap: space.xs, marginBlockStart: space.sm },
  done: { marginInline: space.sm },
});

/**
 * The admin's Link family screen: the person's parent and spouse links with
 * their type and Remove, and a form to add a parent, spouse or child picked by
 * name (E01-REQ-16 to E01-REQ-19).
 */
export function LinkFamilyPage({ person }: LinkFamilyPageProps) {
  const family = useLinkFamily(person.id);
  const linked = linkedKin(person.family);
  const shownName = person.nickname || person.firstName;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    family.add(false);
  };
  const handleKeepLink = () => family.add(true);

  if (family.isOffline) {
    return <OfflinePage />;
  }

  return (
    <>
      <Card title="Link family">
        <p {...stylex.props(styles.subtitle)}>{fullName(person)}</p>
        <OutcomeBanner outcome={family.outcomeFor('list')} personId={person.id} personName={shownName} onKeepLink={handleKeepLink} isPending={family.isPending} />
        {linked.length === 0 ? <p {...stylex.props(styles.empty)}>No family linked yet.</p> : null}
        <ul aria-label="Linked family" {...stylex.props(styles.list)}>
          {linked.map((kin) => (
            <li key={kin.linkId} {...stylex.props(styles.row)}>
              <div {...stylex.props(styles.who)}>
                <Avatar person={{ id: kin.id, firstName: kin.firstName, lastName: kin.lastName }} photoUrl={kin.photo?.thumb} alt={kin.displayName} size="row" />
                <span>
                  <span {...stylex.props(styles.name)}>{kin.displayName}</span>
                  <span {...stylex.props(styles.label)}>{kinLabel(kin)}</span>
                </span>
              </div>
              <div {...stylex.props(styles.controls)}>
                <select
                  aria-label={`Type for ${kin.displayName}`}
                  value={kin.kind}
                  disabled={family.isPending}
                  onChange={(event) => family.change(kin, event.target.value as LinkKind)}
                  {...stylex.props(inputStyles.input, styles.select)}
                >
                  {kindOptions(kin.relation).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Button variant="secondary" onClick={() => family.remove(kin)} isPending={family.isPending} title={`Remove ${kin.displayName}`} sx={styles.remove}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Add family">
        <OutcomeBanner outcome={family.outcomeFor('add')} personId={person.id} personName={shownName} otherName={family.chosen?.name} onKeepLink={handleKeepLink} isPending={family.isPending} />
        <form onSubmit={handleSubmit}>
          <FormField label="Relationship" htmlFor="relation" hint={`How this person is related to ${shownName}.`}>
            <select
              id="relation"
              value={family.relation}
              disabled={family.isPending}
              onChange={(event) => family.chooseRelation(event.target.value as LinkRelation)}
              {...stylex.props(inputStyles.input)}
            >
              {RELATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
          <FamilyPicker personId={person.id} chosen={family.chosen} onChoose={family.choose} onOffline={family.markOffline} disabled={family.isPending} />
          <FormField label="Type" htmlFor="kind">
            <select
              id="kind"
              value={family.kind}
              disabled={family.isPending}
              onChange={(event) => family.chooseKind(event.target.value as LinkKind)}
              {...stylex.props(inputStyles.input)}
            >
              {kindOptions(family.relation).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
          <div {...stylex.props(styles.actions)}>
            <Button type="submit" disabled={!family.chosen} isPending={family.isPending} pendingLabel="Linking…">
              Link
            </Button>
          </div>
        </form>
      </Card>
      <div {...stylex.props(styles.done)}>
        <ButtonLink variant="secondary" href={`/people/${person.id}`}>
          Done
        </ButtonLink>
      </div>
    </>
  );
}
