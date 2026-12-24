'use server';

import { refresh } from 'next/cache';
import { api, ApiError, isOffline } from '@/lib/api/server';
import { logger } from '@/lib/logger';
import type { HideResult } from './index';

/**
 * Hides a person (E01-REQ-22, E01-REQ-23). The page is not refreshed here:
 * the hidden profile is gone, so the caller goes back to the previous screen.
 */
export async function hidePerson(personId: string): Promise<HideResult> {
  const client = await api();
  const reply = await client.POST('/people/{id}/hide', { params: { path: { id: personId } } });
  return toResult(reply.response, reply.error?.error, personId, 'hidePerson');
}

/** Restores a hidden person (E01-REQ-24) and refreshes the page the admin is on. */
export async function restorePerson(personId: string): Promise<HideResult> {
  const client = await api();
  const reply = await client.POST('/people/{id}/restore', { params: { path: { id: personId } } });
  const result = toResult(reply.response, reply.error?.error, personId, 'restorePerson');
  if (result.kind === 'done') {
    refresh();
  }
  return result;
}

// Helpers

function toResult(response: Response, body: ConstructorParameters<typeof ApiError>[1], personId: string, context: string): HideResult {
  if (response.ok) {
    return { kind: 'done' };
  }
  // A 204 reply has no body, so the error is built from the status and body here.
  const error = new ApiError(response.status, body);
  logger.info({ domain: 'hide', context, personId, code: error.code });
  if (isOffline(error)) {
    return { kind: 'offline' };
  }
  return { kind: 'failed' };
}
