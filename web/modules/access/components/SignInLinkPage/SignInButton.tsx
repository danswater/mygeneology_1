'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';

export function SignInButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isPending={pending} pendingLabel="Signing in…">
      Sign in
    </Button>
  );
}
