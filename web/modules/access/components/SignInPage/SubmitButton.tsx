'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';

export function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isPending={pending} pendingLabel="Sending…">
      Email me a sign-in link
    </Button>
  );
}
