'use server';

import { api } from '@/lib/api/server';
import { logger } from '@/lib/logger';
import type { AppearedReport } from './index';

/**
 * Sends a profile's load time to the Go API (E01-REQ-37). A failed report
 * changes nothing for the viewer: it is logged by id and code, never thrown.
 */
export async function reportAppeared(report: AppearedReport): Promise<void> {
  try {
    const client = await api();
    const reply = await client.POST('/events/appeared', {
      body: { surface: 'profile', personId: report.personId, durationMs: report.durationMs, device: report.device },
    });
    if (!reply.response.ok) {
      logger.info({ domain: 'activity', context: 'reportAppeared', personId: report.personId, status: reply.response.status, code: reply.error?.error.code });
    }
  } catch {
    logger.warn({ domain: 'activity', context: 'reportAppeared', personId: report.personId, code: 'report_failed' });
  }
}
