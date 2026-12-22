import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, letterSpacing, space } from '@/app/tokens.stylex';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import type { components } from '@/lib/api';
import { KinTile } from '@/modules/person/components/KinTile';

type Kin = components['schemas']['Kin'];

type FamilyCardProps = { personId: string; family: Kin[]; isAdmin: boolean };

// Group order on the card (E01-REQ-20); the API sends kin already in this order.
const GROUPS: { relation: Kin['relation']; title: string }[] = [
  { relation: 'parent', title: 'Parents' },
  { relation: 'spouse', title: 'Spouses' },
  { relation: 'sibling', title: 'Siblings' },
  { relation: 'child', title: 'Children' },
];

const styles = stylex.create({
  group: {
    color: colors.inkMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.label,
    letterSpacing: letterSpacing.label,
    marginBlockEnd: space.xs,
    marginBlockStart: space.sm,
    textTransform: 'uppercase',
  },
  firstGroup: { marginBlockStart: 0 },
  grid: {
    display: 'grid',
    gap: space.sm,
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  empty: { color: colors.inkMuted, marginBlock: 0 },
  actions: { display: 'flex', marginBlockStart: space.sm },
});

/**
 * Parents, spouses, siblings and children, each a tile that opens that
 * person's profile (E01-REQ-20, E01-REQ-21). Empty groups are left out.
 */
export function FamilyCard({ personId, family, isAdmin }: FamilyCardProps) {
  const groups = GROUPS.map((group) => ({ ...group, kin: family.filter((k) => k.relation === group.relation) })).filter(
    (group) => group.kin.length > 0,
  );

  if (groups.length === 0) {
    return (
      <Card title="Family">
        <p {...stylex.props(styles.empty)}>{isAdmin ? 'No family linked yet.' : 'No family recorded yet.'}</p>
        {isAdmin ? (
          <div {...stylex.props(styles.actions)}>
            <ButtonLink variant="secondary" href={`/people/${personId}/family`} icon={<Icon name="plus" size={20} />}>
              Link family
            </ButtonLink>
          </div>
        ) : null}
      </Card>
    );
  }

  return (
    <Card title="Family">
      {groups.map((group, index) => (
        <section key={group.relation} aria-label={group.title}>
          <h3 {...stylex.props(styles.group, index === 0 && styles.firstGroup)}>{group.title}</h3>
          <ul {...stylex.props(styles.grid)}>
            {group.kin.map((kin) => (
              <li key={kin.id}>
                <KinTile kin={kin} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}
