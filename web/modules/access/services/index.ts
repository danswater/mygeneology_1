import 'server-only';
import { cache } from 'react';
import { api, ApiError, pageData, unwrap } from '@/lib/api/server';
import type { components } from '@/lib/api';
import { accessToken } from '@/lib/supabase';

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

/**
 * True when someone is signed in but the API refuses them: a removed or
 * hidden relative, or a sign-in the family record does not know (E01-REQ-08).
 * Offline counts as not refused, so an outage never signs anyone out.
 */
export async function isRefusedViewer(): Promise<boolean> {
  if (!(await accessToken())) {
    return false;
  }
  try {
    return (await loadViewer()) === undefined;
  } catch {
    return false;
  }
}

/** The admin viewer, or why an admin page is refused: the record is offline, or the viewer is not the admin. */
export type AdminViewer = { kind: 'admin'; viewer: Viewer } | { kind: AdminRefusalReason };
export type AdminRefusalReason = 'offline' | 'notAdmin';

/** Checks that the signed-in viewer is the admin, for the admin-only pages. */
export async function loadAdminViewer(): Promise<AdminViewer> {
  const result = await pageData(loadViewer);
  if (result.kind === 'offline') {
    return { kind: 'offline' };
  }
  if (result.data?.role !== 'admin') {
    return { kind: 'notAdmin' };
  }
  return { kind: 'admin', viewer: result.data };
}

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
