'use client';

import { useEffect } from 'react';

type SignOutOnRefusalProps = { signOut: () => Promise<void> };

/** Signs the refused viewer out once the Not available page shows; renders nothing. */
export function SignOutOnRefusal({ signOut }: SignOutOnRefusalProps) {
  useEffect(() => {
    void signOut();
  }, [signOut]);
  return null;
}
