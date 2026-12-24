'use client';

import { useSyncExternalStore } from 'react';

type LocalDateProps = { iso: string };

const FORMAT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

/**
 * A date in the viewer's own time zone, such as "24 December 2026". The
 * server does not know that zone, so it renders nothing and the browser fills
 * the date in after hydration.
 */
export function LocalDate({ iso }: LocalDateProps) {
  // Setup
  const text = useSyncExternalStore(
    subscribe,
    () => new Date(iso).toLocaleDateString('en-GB', FORMAT),
    () => '',
  );

  // Markup
  return <time dateTime={iso}>{text}</time>;
}

// Helpers

// The viewer's time zone does not change while the page is open.
function subscribe(): () => void {
  return () => {};
}
