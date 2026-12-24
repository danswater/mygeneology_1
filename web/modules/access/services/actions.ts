'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, ApiError, isOffline, unwrap } from '@/lib/api/server';
import { logger } from '@/lib/logger';
import { createSupabaseServer } from '@/lib/supabase';
import { fullName } from '@/utils';

/**
 * Sends the sign-in request to the Go API, which decides whether to email a
 * link (AD-15). Every address gets the same "check your email" page.
 */
export async function requestSignIn(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim();
  const client = await api();
  const reply = await client.POST('/sign-in-requests', { body: { email } });
  if (!reply.response.ok) {
    logger.warn({ domain: 'access', context: 'requestSignIn', status: reply.response.status });
  }
  redirect('/sign-in/check-email');
}

/**
 * Verifies the emailed link's token when "Sign in" is tapped, never on page
 * load, so an email scanner can't spend the link (AD-7). Runs on the server.
 * Invitation emails carry type "invite"; sign-in emails carry type "email".
 */
export async function verifySignIn(formData: FormData): Promise<void> {
  const tokenHash = String(formData.get('token_hash') ?? '');
  const type = formData.get('type') === 'invite' ? 'invite' : 'email';
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) {
    logger.info({ domain: 'access', context: 'verifySignIn', code: error.code ?? 'verify_failed' });
    redirect('/auth/confirm?expired=1');
  }
  redirect('/');
}

/**
 * Signs out a viewer the API refused, on the Not available page, without
 * leaving it; the next page is Sign in (Design, Signed out on refusal). Only
 * this browser's session goes: the API has already ended the rest.
 */
export async function signOutRefused(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut({ scope: 'local' });
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect('/sign-in');
}

export type InviteResult =
  | { kind: 'idle' }
  | { kind: 'sent'; email: string }
  | { kind: 'inUse'; holderId: string; holderName: string; email: string }
  | { kind: 'notSent'; email: string }
  | { kind: 'refused'; message: string; email: string }
  | { kind: 'offline'; email: string };

/**
 * Sends or resends an invitation from the Invite and access screen
 * (E01-REQ-04 to E01-REQ-06). The holder of an address already in use is named
 * by looking them up, since the API names them only by id.
 */
export async function sendInvitation(_previous: InviteResult, formData: FormData): Promise<InviteResult> {
  const personId = String(formData.get('personId') ?? '');
  const email = String(formData.get('email') ?? '').trim();
  const client = await api();
  try {
    unwrap(await client.PUT('/people/{id}/invitation', { params: { path: { id: personId } }, body: { email } }));
  } catch (error) {
    return await toInviteResult(personId, email, error);
  } finally {
    revalidatePath(`/people/${personId}/invite`);
  }
  return { kind: 'sent', email: email.toLowerCase() };
}

async function toInviteResult(personId: string, email: string, error: unknown): Promise<InviteResult> {
  // email_not_sent is a 502, which isOffline would read as the record being down.
  if (error instanceof ApiError && error.code === 'email_not_sent') {
    logger.info({ domain: 'access', context: 'sendInvitation', personId, code: error.code });
    return { kind: 'notSent', email };
  }
  if (isOffline(error)) {
    return { kind: 'offline', email };
  }
  if (!(error instanceof ApiError)) {
    throw error;
  }
  logger.info({ domain: 'access', context: 'sendInvitation', personId, code: error.code });
  if (error.code === 'email_in_use') {
    const holderId = String(error.details.personId ?? '');
    return { kind: 'inUse', holderId, holderName: await holderName(holderId), email };
  }
  if (error.code === 'invalid_field' && error.details.field === 'id') {
    // The person stopped counting as living after this screen opened (E01-OQ-5).
    return { kind: 'refused', message: 'Only a living person can be invited.', email };
  }
  if (error.code === 'invalid_field') {
    return { kind: 'refused', message: 'Check the email address.', email };
  }
  return { kind: 'refused', message: error.apiMessage || 'Something went wrong. Try again.', email };
}

async function holderName(holderId: string): Promise<string> {
  const client = await api();
  const reply = await client.GET('/people/{id}', { params: { path: { id: holderId } } });
  if (!reply.data) {
    return 'Another relative';
  }
  return fullName(reply.data);
}

export type RemoveAccessResult = { kind: 'removed' } | { kind: 'offline' } | { kind: 'failed' };

/** Removes a relative's access (E01-REQ-08); the Invite and access screen then reads removed. */
export async function removeAccess(personId: string): Promise<RemoveAccessResult> {
  const client = await api();
  const reply = await client.DELETE('/people/{id}/access', { params: { path: { id: personId } } });
  if (reply.response.ok) {
    revalidatePath(`/people/${personId}/invite`);
    return { kind: 'removed' };
  }
  // A 204 reply has no body, so unwrap does not apply.
  const error = new ApiError(reply.response.status, reply.error?.error);
  logger.info({ domain: 'access', context: 'removeAccess', personId, code: error.code });
  return isOffline(error) ? { kind: 'offline' } : { kind: 'failed' };
}
