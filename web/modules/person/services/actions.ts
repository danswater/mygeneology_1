'use server';

import { redirect } from 'next/navigation';
import { api, ApiError, isOffline, unwrap } from '@/lib/api/server';
import type { components } from '@/lib/api';
import { logger } from '@/lib/logger';
import { readPersonForm, toPersonInput } from './personForm';
import { isPhotoReason } from './photoCheck';

/** A possible duplicate from the API; hidden marks a hidden person the admin can restore instead (S4). */
export type DuplicateMatch = { id: string; name: string; birthYear: number; sex: components['schemas']['Sex']; hidden?: boolean };

export type SaveResult =
  | { kind: 'refused'; code: string; message: string; fields: string[] }
  | { kind: 'duplicate'; matches: DuplicateMatch[] }
  | { kind: 'offline' }
  | { kind: 'notFound' };

/**
 * Saves the add or edit form: the person, then the photo, then (for "Add
 * yourself") the admin's link to her own record. Opens the profile when done.
 */
export async function savePerson(form: FormData): Promise<SaveResult> {
  const mode = String(form.get('mode') ?? 'add');
  const personId = String(form.get('personId') ?? '');
  const input = toPersonInput(readPersonForm(form), form.get('acknowledgeWarnings') === 'true');
  const client = await api();

  let id: string;
  try {
    const saved =
      mode === 'edit'
        ? unwrap(await client.PATCH('/people/{id}', { params: { path: { id: personId } }, body: input }))
        : unwrap(await client.POST('/people', { body: input }));
    id = saved.id;
    if (mode === 'self') {
      const linked = await client.PUT('/me/person', { body: { personId: id } });
      if (!linked.response.ok) {
        logger.error({ domain: 'person', context: 'savePerson', personId: id, status: linked.response.status });
      }
    }
  } catch (error) {
    return toResult(error);
  }

  const photoReason = await savePhoto(id, form);
  if (photoReason) {
    redirect(`/people/${id}/edit?photo=${photoReason}`);
  }
  redirect(`/people/${id}`);
}

// Returns a refusal reason, or undefined when the photo was saved or untouched.
async function savePhoto(id: string, form: FormData): Promise<string | undefined> {
  const client = await api();
  const file = form.get('photo');
  if (file instanceof File && file.size > 0) {
    const body = new FormData();
    body.append('file', file, 'photo');
    const reply = await client.PUT('/people/{id}/photo', {
      params: { path: { id } },
      // The generated type describes the multipart body; openapi-fetch sends FormData as-is.
      body: { file: '' },
      bodySerializer: () => body,
    });
    if (reply.response.ok) {
      return undefined;
    }
    const reason = (reply.error?.error.details as { reason?: unknown } | undefined)?.reason;
    logger.info({ domain: 'person', context: 'savePhoto', personId: id, code: reply.error?.error.code, status: reply.response.status });
    return isPhotoReason(reason) ? reason : 'unreadable';
  }
  if (form.get('removePhoto') === 'true') {
    await client.DELETE('/people/{id}/photo', { params: { path: { id } } });
  }
  return undefined;
}

function toResult(error: unknown): SaveResult {
  if (isOffline(error)) {
    return { kind: 'offline' };
  }
  if (!(error instanceof ApiError)) {
    throw error;
  }
  logger.info({ domain: 'person', context: 'savePerson', code: error.code, status: error.status });
  if (error.code === 'not_found') {
    return { kind: 'notFound' };
  }
  if (error.code === 'possible_duplicate') {
    return { kind: 'duplicate', matches: (error.details.matches as DuplicateMatch[] | undefined) ?? [] };
  }
  const field = typeof error.details.field === 'string' ? [error.details.field] : [];
  const fields = Array.isArray(error.details.fields) ? (error.details.fields as string[]) : field;
  return { kind: 'refused', code: error.code, message: messageFor(error), fields };
}

function messageFor(error: ApiError): string {
  if (error.code === 'death_before_birth') {
    return 'The death date is before the birth date. Check both dates.';
  }
  return error.apiMessage || 'Check the highlighted field.';
}
