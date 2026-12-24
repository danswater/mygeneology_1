import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, radii, space } from '@/app/tokens.stylex';
import { Card } from '@/components/Card';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';
import {
  type Activity,
  cameBackFill,
  cameBackShare,
  formatMonth,
  formatPercent,
  formatSeconds,
  loadFill,
  peopleFill,
} from '@/modules/activity/services';
import { StatRow } from './StatRow';

type ActivityPageProps = { activity: Activity };

const NO_VALUE = '–';

const styles = stylex.create({
  footnote: {
    alignItems: 'center',
    color: colors.inkMuted,
    display: 'flex',
    fontSize: fontSize.caption,
    gap: space.xxs,
    marginBlockEnd: 0,
    marginBlockStart: space.sm,
  },
  skeletonRow: { paddingBlock: space.sm },
  skeleton: { backgroundColor: colors.hover, borderRadius: radii.sm },
  skeletonLabel: { height: fontSize.number, marginBlockEnd: space.xs, width: '70%' },
  skeletonBar: { height: space.xs, width: '100%' },
});

/**
 * Menu › Activity (admin): people in the family record, relatives who came
 * back this month and the phone load time 3 in 4 opens meet, each against
 * its goal (E01-REQ-34, E01-REQ-36, E01-REQ-38).
 */
export function ActivityPage({ activity }: ActivityPageProps) {
  const title = `Activity · ${formatMonth(activity.month)}`;
  if (!activity.anyActivity) {
    return (
      <>
        <Card title={title}>{null}</Card>
        <CenteredMessage title="No activity yet">Numbers appear once relatives start opening profiles.</CenteredMessage>
      </>
    );
  }
  const share = cameBackShare(activity);
  const loadMs = activity.phoneAppearP75Ms;
  return (
    <>
      <Card title={title}>
        <StatRow
          label="People in the family record"
          goal="Goal: 40 · good: 80"
          value={String(activity.peopleCount)}
          fill={peopleFill(activity.peopleCount)}
        />
        <StatRow
          label="Relatives who came back this month"
          goal={`${activity.relativesCameBack} of ${activity.relativesWithAccess} relatives with access · goal 20%`}
          value={share === undefined ? NO_VALUE : formatPercent(share)}
          fill={cameBackFill(share)}
        />
        <StatRow
          label="Phone load time, 3 in 4 opens"
          goal="Must stay under 4 s · good: 2.5 s"
          value={loadMs === undefined ? NO_VALUE : formatSeconds(loadMs)}
          fill={loadFill(loadMs)}
          note={loadMs === undefined ? 'No phone opens yet this month' : undefined}
        />
        <p {...stylex.props(styles.footnote)}>
          <Icon name="lock" size={14} />
          Only you see this page. Counts leave out you and hidden people.
        </p>
      </Card>
    </>
  );
}

/** Three grey stat rows while the measures load. */
export function ActivitySkeleton() {
  return (
    <Card>
      <div aria-busy="true" aria-label="Loading">
        {[0, 1, 2].map((key) => (
          <div key={key} {...stylex.props(styles.skeletonRow)}>
            <div {...stylex.props(styles.skeleton, styles.skeletonLabel)} />
            <div {...stylex.props(styles.skeleton, styles.skeletonBar)} />
          </div>
        ))}
      </div>
    </Card>
  );
}
