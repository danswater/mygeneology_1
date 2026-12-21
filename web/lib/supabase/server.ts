import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { supabaseConfig } from '@/lib/env';

/**
 * Supabase for sign-in only, with the public key (AD-2, AD-15). Family data
 * never comes from here; it comes from the Go API.
 */
export async function createSupabaseServer() {
  const cookieStore = await cookies();
  const { url, publishableKey } = supabaseConfig();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // A server component can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in person's access token, passed on to the Go API (AD-12). */
export async function accessToken(): Promise<string | undefined> {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}
