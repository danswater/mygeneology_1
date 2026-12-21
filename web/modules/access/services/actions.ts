'use server';

import { redirect } from 'next/navigation';
import { api } from '@/lib/api/server';
import { logger } from '@/lib/logger';
import { createSupabaseServer } from '@/lib/supabase';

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
 */
export async function verifySignIn(formData: FormData): Promise<void> {
  const tokenHash = String(formData.get('token_hash') ?? '');
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (error) {
    logger.info({ domain: 'access', context: 'verifySignIn', code: error.code ?? 'verify_failed' });
    redirect('/auth/confirm?expired=1');
  }
  redirect('/');
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect('/sign-in');
}
