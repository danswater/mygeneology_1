'use client';

import { useSyncExternalStore } from 'react';
import { formatTimeAgo } from '@/utils';

type TimeAgoProps = { iso: string };

/**
 * How long ago a time was, such as "3 days ago", by the viewer's own
 * calendar. The server does not know the viewer's time zone, so it renders
 * nothing and the browser fills the words in after hydration.
 */
export function TimeAgo({ iso }: TimeAgoProps) {
  // Setup
  const text = useSyncExternalStore(
    subscribe,
    () => formatTimeAgo(iso, new Date()),
    () => '',
  );

  // Markup
  return <time dateTime={iso}>{text}</time>;
}

// Helpers

// The words are read once per render; a page left open overnight keeps them.
function subscribe(): () => void {
  return () => {};
}
