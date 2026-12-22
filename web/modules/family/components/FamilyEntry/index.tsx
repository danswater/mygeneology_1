import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, space } from '@/app/tokens.stylex';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';

type FamilyEntryProps = { personId: string };

const styles = stylex.create({
  hint: { color: colors.inkMuted, fontSize: fontSize.small, marginBlockEnd: space.sm, marginBlockStart: 0 },
  actions: { display: 'flex' },
});

/** Edit › Family: opens the Link family screen (EXPERIENCE.md, Information Architecture). */
export function FamilyEntry({ personId }: FamilyEntryProps) {
  return (
    <Card title="Family">
      <p {...stylex.props(styles.hint)}>Parents, spouses and children.</p>
      <div {...stylex.props(styles.actions)}>
        <ButtonLink variant="secondary" href={`/people/${personId}/family`} icon={<Icon name="plus" size={20} />}>
          Link family
        </ButtonLink>
      </div>
    </Card>
  );
}
