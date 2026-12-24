import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isOffline, unwrap } from '@/lib/api/client';
import { isRefusedViewer } from '@/modules/access/services';

type Reply = { data?: unknown; error?: unknown; response: Response };

const get = vi.fn<() => Promise<Reply>>();
const accessToken = vi.fn<() => Promise<string | undefined>>();

// The real error mapping and the real ApiError; only the HTTP call and the cookie are faked.
vi.mock('@/lib/api/server', () => ({ api: async () => ({ GET: get }), ApiError, isOffline, unwrap, pageData: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ accessToken: () => accessToken() }));

function failure(status: number, code?: string): Reply {
  return { error: code ? { error: { code, message: 'x' } } : undefined, response: new Response(null, { status }) };
}

describe('isRefusedViewer', () => {
  beforeEach(() => {
    get.mockReset();
    accessToken.mockReset();
    accessToken.mockResolvedValue('token');
  });

  it('E01-REQ-08: a signed-in viewer the API does not know is refused, so they are signed out', async () => {
    get.mockResolvedValue(failure(404, 'not_found'));
    expect(await isRefusedViewer()).toBe(true);
  });

  it.each([
    ['the record is offline', () => get.mockResolvedValue(failure(503, 'database_unavailable'))],
    ['the API cannot be reached', () => get.mockRejectedValue(new TypeError('fetch failed'))],
    ['the API fails another way', () => get.mockResolvedValue(failure(500))],
  ])('an outage never signs anyone out: not refused when %s', async (_, arrange) => {
    arrange();
    expect(await isRefusedViewer()).toBe(false);
  });

  it('nobody signed in is not refused, and the API is not asked', async () => {
    accessToken.mockResolvedValue(undefined);
    expect(await isRefusedViewer()).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });

  it('a known viewer is not refused', async () => {
    get.mockResolvedValue({ data: { role: 'relative', personId: 'p' }, response: new Response(null, { status: 200 }) });
    expect(await isRefusedViewer()).toBe(false);
  });
});
