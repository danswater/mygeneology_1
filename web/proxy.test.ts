// @vitest-environment node
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { proxy } from '@/proxy';
import { isOutage } from '@/lib/supabase/proxy';

const refreshSession = vi.fn();

vi.mock('@/lib/supabase/proxy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase/proxy')>()),
  refreshSession: (request: NextRequest) => refreshSession(request),
}));

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`);

describe('proxy', () => {
  beforeEach(() => {
    refreshSession.mockReset();
  });

  it('sends a signed-out visitor to Sign in (INV-2)', async () => {
    refreshSession.mockResolvedValue({ response: NextResponse.next(), signedIn: false, outage: false });
    const reply = await proxy(request('/people/abc'));
    expect(reply.headers.get('location')).toBe('http://localhost:3000/sign-in');
  });

  it('sends a viewer to Offline when the session cannot be checked during an outage (E01-REQ-32)', async () => {
    refreshSession.mockResolvedValue({ response: NextResponse.next(), signedIn: false, outage: true });
    const reply = await proxy(request('/people/abc'));
    expect(reply.headers.get('location')).toBe('http://localhost:3000/offline');
  });

  it('lets public pages through during an outage', async () => {
    const response = NextResponse.next();
    refreshSession.mockResolvedValue({ response, signedIn: false, outage: true });
    expect(await proxy(request('/offline'))).toBe(response);
  });
});

describe('isOutage', () => {
  it.each([
    ['no error', null, false],
    ['a missing session', new AuthSessionMissingError(), false],
    ['an invalid token', new AuthApiError('bad jwt', 403, 'bad_jwt'), false],
    ['a network failure', new AuthRetryableFetchError('fetch failed', 0), true],
    ['a 503 from Supabase', new AuthApiError('unavailable', 503, undefined), true],
  ])('%s', (_name, error, expected) => {
    expect(isOutage(error)).toBe(expected);
  });
});
