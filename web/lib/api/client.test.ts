import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ accessToken: vi.fn(async () => 'viewer-token') }));

const METADATA = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity';
const API = 'https://api-abc-as.a.run.app';

// An unsigned token whose payload says it expires at `exp` (seconds).
function identityToken(exp: number): string {
  const payload = Buffer.from(JSON.stringify({ aud: API, exp })).toString('base64url');
  return `eyJhbGciOiJSUzI1NiJ9.${payload}.sig`;
}

type Seen = { url: string; headers: Headers };

function stubFetch(identity: () => Response): Seen[] {
  const seen: Seen[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request | string, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      seen.push({ url: request.url, headers: request.headers });
      if (request.url.startsWith(METADATA)) {
        return identity();
      }
      return new Response(JSON.stringify({ role: 'admin' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
  return seen;
}

async function loadClient() {
  vi.resetModules();
  return import('./client');
}

describe('api() on Cloud Run (AD-12)', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', API);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends the web service identity and keeps the viewer token', async () => {
    vi.stubEnv('API_AUDIENCE', API);
    const token = identityToken(Math.floor(Date.now() / 1000) + 3600);
    const seen = stubFetch(() => new Response(token));
    const { api } = await loadClient();

    await (await api()).GET('/me');

    const metadata = seen.find((s) => s.url.startsWith(METADATA));
    expect(metadata?.headers.get('Metadata-Flavor')).toBe('Google');
    expect(new URL(metadata?.url ?? '').searchParams.get('audience')).toBe(API);
    const call = seen.find((s) => s.url === `${API}/me`);
    expect(call?.headers.get('X-Serverless-Authorization')).toBe(`Bearer ${token}`);
    expect(call?.headers.get('Authorization')).toBe('Bearer viewer-token');
  });

  it('asks the metadata server once while the token is fresh', async () => {
    vi.stubEnv('API_AUDIENCE', API);
    const seen = stubFetch(() => new Response(identityToken(Math.floor(Date.now() / 1000) + 3600)));
    const { api } = await loadClient();

    await (await api()).GET('/me');
    await (await api()).GET('/me');

    expect(seen.filter((s) => s.url.startsWith(METADATA))).toHaveLength(1);
  });

  it('asks again when the token is within five minutes of expiring', async () => {
    vi.stubEnv('API_AUDIENCE', API);
    const seen = stubFetch(() => new Response(identityToken(Math.floor(Date.now() / 1000) + 120)));
    const { api } = await loadClient();

    await (await api()).GET('/me');
    await (await api()).GET('/me');

    expect(seen.filter((s) => s.url.startsWith(METADATA))).toHaveLength(2);
  });

  it('sends no identity off the cloud', async () => {
    const seen = stubFetch(() => new Response('unused'));
    const { api } = await loadClient();

    await (await api()).GET('/me');

    expect(seen.some((s) => s.url.startsWith(METADATA))).toBe(false);
    expect(seen[0]?.headers.has('X-Serverless-Authorization')).toBe(false);
    expect(seen[0]?.headers.get('Authorization')).toBe('Bearer viewer-token');
  });

  it('reads as offline when the metadata server refuses', async () => {
    vi.stubEnv('API_AUDIENCE', API);
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const seen = stubFetch(() => new Response('no', { status: 500 }));
    const { api, isOffline, unwrap } = await loadClient();

    const reply = await (await api()).GET('/me');

    expect(seen.some((s) => s.url === `${API}/me`)).toBe(false);
    expect(() => unwrap(reply)).toThrow();
    try {
      unwrap(reply);
    } catch (error) {
      expect(isOffline(error)).toBe(true);
    }
  });
});
