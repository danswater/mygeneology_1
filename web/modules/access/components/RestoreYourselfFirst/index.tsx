import { ButtonLink } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';

/**
 * While the admin's own person record is hidden: she restores it from Hidden
 * people, so she never adds a second record of herself (S4).
 */
export function RestoreYourselfFirst() {
  return (
    <CenteredMessage
      title="Your own record is hidden."
      icon={<Icon name="eye" size={56} />}
      action={
        <ButtonLink href="/hidden" icon={<Icon name="eye" />}>
          Hidden people
        </ButtonLink>
      }
    >
      Restore it from Hidden people to land on your profile again.
    </CenteredMessage>
  );
}
