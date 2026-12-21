import { ButtonLink } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';

/** After the admin's first sign-in, before she has a person record of her own. */
export function AddYourselfFirst() {
  return (
    <CenteredMessage
      title="Add yourself first, then your family."
      icon={<Icon name="person" size={56} />}
      action={
        <ButtonLink href="/people/new?self=1" icon={<Icon name="plus" />}>
          Add yourself
        </ButtonLink>
      }
    >
      You&apos;ll land on your own profile each time you sign in.
    </CenteredMessage>
  );
}
