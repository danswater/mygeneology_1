import * as stylex from '@stylexjs/stylex';
import { space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { type Outcome, youngParentMessage } from '@/modules/family/services';

type OutcomeBannerProps = {
  outcome: Outcome | undefined;
  personId: string;
  personName: string;
  otherName?: string;
  onKeepLink: () => void;
  isPending: boolean;
};

const styles = stylex.create({
  keep: { marginBlockStart: space.xs },
});

/** The refusal, warning or confirmation after a link call (EXPERIENCE.md, Warning and Refusal banners). */
export function OutcomeBanner({ outcome, personId, personName, otherName, onKeepLink, isPending }: OutcomeBannerProps) {
  switch (outcome?.kind) {
    case 'refused':
      return <Banner tone="refusal">{outcome.message}</Banner>;
    case 'notFound':
      return <Banner tone="refusal">This person or link is no longer in the family record.</Banner>;
    case 'youngParent': {
      const other = otherName ?? 'This person';
      const [parent, child] = outcome.parentId === personId ? [personName, other] : [other, personName];
      return (
        <Banner tone="warning">
          {youngParentMessage(parent, child, outcome.age)}
          <div {...stylex.props(styles.keep)}>
            <Button variant="secondary" onClick={onKeepLink} isPending={isPending} pendingLabel="Linking…">
              Keep the link
            </Button>
          </div>
        </Banner>
      );
    }
    case 'linked':
      return <Banner tone="info">{outcome.name} is linked.</Banner>;
    case 'removed':
      return <Banner tone="info">{outcome.name} is no longer linked.</Banner>;
    default:
      return null;
  }
}
