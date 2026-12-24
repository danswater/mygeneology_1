import 'server-only';

// Server-only settings. None use NEXT_PUBLIC_: the browser needs none (AD-2).

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

export function apiUrl(): string {
  return required('API_URL').replace(/\/$/, '');
}

/**
 * The Go API's Cloud Run address, the audience of the web service's identity
 * token (AD-12). Unset off the cloud, where no token is sent.
 */
export function apiAudience(): string | undefined {
  return process.env.API_AUDIENCE?.trim() || undefined;
}

export function supabaseConfig(): { url: string; publishableKey: string } {
  return { url: required('SUPABASE_URL'), publishableKey: required('SUPABASE_PUBLISHABLE_KEY') };
}

/** Names shown on the sign-in pages, with neutral fallbacks. */
export function familyNames(): { familyRecord: string; adminName: string } {
  const family = process.env.FAMILY_NAME?.trim();
  const admin = process.env.ADMIN_NAME?.trim();
  return {
    familyRecord: family ? `The ${family} family record` : 'The family record',
    adminName: admin || 'the family admin',
  };
}
