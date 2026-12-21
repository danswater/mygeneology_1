import { createServerClient } from '@supabase/ssr';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { type NextRequest, NextResponse } from 'next/server';

export type SessionState = { response: NextResponse; signedIn: boolean; outage: boolean };

/**
 * Refreshes the sign-in session cookie on each request and reports whether
 * someone is signed in. Runs on the server; the browser never calls Supabase
 * for this. `outage` means Supabase could not be reached or failed (a network
 * error or a 5xx), as opposed to a missing or invalid session.
 */
export async function refreshSession(request: NextRequest): Promise<SessionState> {
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL ?? '';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims();
  return { response, signedIn: Boolean(data?.claims), outage: isOutage(error) };
}

/** True for an error that means Supabase is unreachable or failing, not a bad session. */
export function isOutage(error: unknown): boolean {
  if (!error) {
    return false;
  }
  if (isAuthRetryableFetchError(error)) {
    return true;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' && status >= 500;
}
