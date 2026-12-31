import 'server-only';

// The web service's own Google identity, sent to the Go API so Cloud Run lets
// the call through (AD-12). Off the cloud there is no audience and no token.

const METADATA_IDENTITY =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity';

// A token is refreshed this long before it expires (Google's last an hour).
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

type Cached = { audience: string; token: string; expiresAt: number };

let cached: Cached | undefined;

/**
 * A Google identity token for the web service's Cloud Run identity, with the
 * Go API's address as its audience, or undefined when no audience is set.
 */
export async function serviceIdentityToken(audience: string | undefined, now = Date.now()): Promise<string | undefined> {
  if (!audience) {
    return undefined;
  }
  if (cached && cached.audience === audience && cached.expiresAt - REFRESH_MARGIN_MS > now) {
    return cached.token;
  }
  const reply = await fetch(`${METADATA_IDENTITY}?audience=${encodeURIComponent(audience)}&format=full`, {
    headers: { 'Metadata-Flavor': 'Google' },
    cache: 'no-store',
  });
  if (!reply.ok) {
    throw new Error(`identity token: metadata server answered ${reply.status}`);
  }
  const token = (await reply.text()).trim();
  cached = { audience, token, expiresAt: expiryOf(token) ?? now };
  return token;
}

/** The token's expiry in milliseconds, read from its unverified payload. */
function expiryOf(token: string): number | undefined {
  const payload = token.split('.')[1];
  if (!payload) {
    return undefined;
  }
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp?: unknown };
    return typeof claims.exp === 'number' ? claims.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

