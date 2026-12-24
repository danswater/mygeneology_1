'use server';

import { refresh } from 'next/cache';
import { api, ApiError, isOffline, unwrap } from '@/lib/api/server';
import { logger } from '@/lib/logger';
import { type FindResult, type LinkKind, type LinkRelation, type LinkResult, MIN_PICKER_LETTERS, type NewLink, type ParentKind, type SpouseStatus } from './index';

const PARENT_KINDS: readonly string[] = ['biological', 'adoptive', 'step'];
const SPOUSE_STATUSES: readonly string[] = ['current', 'former'];

/**
 * Links the person to a parent, spouse or child (E01-REQ-16, E01-REQ-17).
 * A child link is a parent link with the person as the parent.
 */
export async function addLink(link: NewLink): Promise<LinkResult> {
  const client = await api();
  try {
    if (link.relation === 'spouse') {
      unwrap(await client.POST('/spouse-links', { body: { personId: link.personId, spouseId: link.otherId, status: spouseStatus(link.kind) } }));
    } else {
      const [parentId, childId] = link.relation === 'parent' ? [link.otherId, link.personId] : [link.personId, link.otherId];
      unwrap(
        await client.POST('/parent-links', {
          body: { parentId, childId, kind: parentKind(link.kind), acknowledgeWarnings: link.acknowledgeWarnings },
        }),
      );
    }
  } catch (error) {
    return toResult(error, 'addLink');
  }
  refresh();
  return { kind: 'saved' };
}

/** Changes a parent link's type or a spouse link's current or former mark. */
export async function changeLink(relation: LinkRelation, linkId: string, kind: LinkKind): Promise<LinkResult> {
  const client = await api();
  try {
    if (relation === 'spouse') {
      unwrap(await client.PATCH('/spouse-links/{id}', { params: { path: { id: linkId } }, body: { status: spouseStatus(kind) } }));
    } else {
      unwrap(await client.PATCH('/parent-links/{id}', { params: { path: { id: linkId } }, body: { kind: parentKind(kind) } }));
    }
  } catch (error) {
    return toResult(error, 'changeLink');
  }
  refresh();
  return { kind: 'saved' };
}

/** Removes a parent link or a spouse link. */
export async function removeLink(relation: LinkRelation, linkId: string): Promise<LinkResult> {
  const client = await api();
  const options = { params: { path: { id: linkId } } };
  const reply = relation === 'spouse' ? await client.DELETE('/spouse-links/{id}', options) : await client.DELETE('/parent-links/{id}', options);
  if (!reply.response.ok) {
    // A 204 has no body, so unwrap does not apply.
    return toResult(new ApiError(reply.response.status, reply.error?.error), 'removeLink');
  }
  refresh();
  return { kind: 'saved' };
}

/**
 * People whose name holds the letters typed, for the family picker and
 * Search; one letter finds nobody. A viewer the API refuses gets refused.
 */
export async function findPeople(name: string): Promise<FindResult> {
  const query = name.trim();
  if (query.length < MIN_PICKER_LETTERS) {
    return { kind: 'found', people: [] };
  }
  const client = await api();
  try {
    return { kind: 'found', people: unwrap(await client.GET('/people', { params: { query: { name: query } } })) };
  } catch (error) {
    if (isOffline(error)) {
      return { kind: 'offline' };
    }
    if (!(error instanceof ApiError)) {
      throw error;
    }
    logger.info({ domain: 'family', context: 'findPeople', code: error.code, status: error.status });
    return error.code === 'not_found' ? { kind: 'refused' } : { kind: 'failed' };
  }
}

// Helpers

function parentKind(kind: LinkKind): ParentKind {
  if (!PARENT_KINDS.includes(kind)) {
    throw new Error('Unknown parent link kind');
  }
  return kind as ParentKind;
}

function spouseStatus(kind: LinkKind): SpouseStatus {
  if (!SPOUSE_STATUSES.includes(kind)) {
    throw new Error('Unknown spouse link status');
  }
  return kind as SpouseStatus;
}

function toResult(error: unknown, context: string): LinkResult {
  if (isOffline(error)) {
    return { kind: 'offline' };
  }
  if (!(error instanceof ApiError)) {
    throw error;
  }
  logger.info({ domain: 'family', context, code: error.code, status: error.status });
  if (error.code === 'not_found') {
    return { kind: 'notFound' };
  }
  if (error.code === 'young_parent') {
    return { kind: 'youngParent', parentId: String(error.details.parentId ?? ''), age: Number(error.details.age ?? 0) };
  }
  if (error.code === 'own_ancestor') {
    return { kind: 'refused', code: error.code, message: 'That link would make someone their own ancestor. Check who is the parent and who is the child.' };
  }
  return { kind: 'refused', code: error.code, message: error.apiMessage || 'This link could not be saved.' };
}
