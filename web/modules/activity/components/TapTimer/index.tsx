'use client';

import { useEffect } from 'react';
import { appearTimer } from '@/modules/activity/services/appearTimer';

/**
 * Notes when a link inside the app is tapped, so a profile reached by that
 * tap is timed from it (AD-20). It shows nothing.
 */
export function TapTimer() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.origin !== window.location.origin) {
        return;
      }
      appearTimer.noteTap(link.pathname, event.timeStamp);
    };
    // Capture runs before the router moves, so the tap time is the tap's own.
    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, []);

  return null;
}
