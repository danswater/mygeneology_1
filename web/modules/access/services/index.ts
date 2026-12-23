import 'server-only';
import { cache } from 'react';
import { api, ApiError, unwrap } from '@/lib/api/server';
import type { components } from '@/lib/api';

export type Viewer = components['schemas']['Viewer'];
export type Access = components['schemas']['Access'];

/**
 * The signed-in viewer, or undefined when the API does not know them. Throws
 * an ApiError when the record is offline. Asked once per request, however
 * many layouts and pages need it.
 */
export const loadViewer = cache(async (): Promise<Viewer | undefined> => {
  const client = await api();
  try {
    return unwrap(await client.GET('/me'));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'not_found') {
      return undefined;
    }
    throw error;
  }
});

/** One person's access state, for the admin's Invite and access screen. */
export async function loadAccess(personId: string): Promise<Access> {
  const client = await api();
  return unwrap(await client.GET('/people/{id}/access', { params: { path: { id: personId } } }));
}

/** Where a viewer lands after sign-in: their own profile, else the "Add yourself first" prompt. */
export function landingPath(viewer: Viewer): string {
  if (viewer.personId) {
    return `/people/${viewer.personId}`;
  }
  return '/welcome';
}
