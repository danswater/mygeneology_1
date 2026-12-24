'use client';

import { useEffect } from 'react';

type SignOutOnRefusalProps = { signOut: () => Promise<void> };

/**
 * Signs the refused viewer out once the Not available page shows, and drops
 * what this tab kept for them, such as their last search; renders nothing.
 */
export function SignOutOnRefusal({ signOut }: SignOutOnRefusalProps) {
  useEffect(() => {
    window.sessionStorage.clear();
    void signOut();
  }, [signOut]);
  return null;
}
