'use client';

import { useEffect } from 'react';
import { reportAppeared } from '@/modules/activity/services/actions';
import { appearTimer } from '@/modules/activity/services/appearTimer';
import { deviceOf } from '@/modules/activity/services';

type AppearedReportProps = { personId: string };

/**
 * Reports how long the profile took to appear, once its header shows with
 * data (E01-REQ-37, AD-20). It shows nothing, and a failed report changes
 * nothing on the page.
 */
export function AppearedReport({ personId }: AppearedReportProps) {
  // Logic
  useEffect(() => {
    // The router has moved the address to this profile before its effects run.
    const durationMs = appearTimer.take(window.location.pathname, performance.now(), loadedPath());
    if (durationMs === undefined) {
      return;
    }
    reportAppeared({ personId, durationMs: Math.max(0, Math.round(durationMs)), device: deviceOf(navigator) }).catch(() => undefined);
  }, [personId]);

  // Markup
  return null;
}

// Helpers

/** The path the browser itself loaded in this tab, before any move inside the app. */
function loadedPath(): string | undefined {
  const [entry] = performance.getEntriesByType('navigation');
  return entry ? new URL(entry.name).pathname : undefined;
}
