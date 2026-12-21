import 'server-only';
import { api, ApiError, unwrap } from '@/lib/api/server';
import type { components } from '@/lib/api';

export type Viewer = components['schemas']['Viewer'];

/**
 * The signed-in viewer, or undefined when the API does not know them. Throws
 * an ApiError when the record is offline.
 */
export async function loadViewer(): Promise<Viewer | undefined> {
  const client = await api();
  try {
    return unwrap(await client.GET('/me'));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'not_found') {
      return undefined;
    }
    throw error;
  }
}

/** Where a viewer lands after sign-in: their own profile, else the "Add yourself first" prompt. */
export function landingPath(viewer: Viewer): string {
  if (viewer.personId) {
    return `/people/${viewer.personId}`;
  }
  return '/welcome';
}
