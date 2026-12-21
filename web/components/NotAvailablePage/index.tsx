import { ButtonLink } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';

/** One page for a missing person, a forbidden person or a forbidden page (INV-2). */
export function NotAvailablePage() {
  return (
    <CenteredMessage
      title="This page isn't available"
      action={
        <ButtonLink href="/" variant="secondary">
          Go to my profile
        </ButtonLink>
      }
    >
      It may have moved, or you may not have access to it.
    </CenteredMessage>
  );
}
