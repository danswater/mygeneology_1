import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isOffline, unwrap } from '@/lib/api/client';
import { sendInvitation } from '@/modules/access/services/actions';

type Reply = { data?: unknown; error?: unknown; response: Response };

const put = vi.fn<() => Promise<Reply>>();
const get = vi.fn<() => Promise<Reply>>();

// The real error mapping and the real ApiError; only the HTTP calls are faked.
vi.mock('@/lib/api/server', () => ({ api: async () => ({ PUT: put, GET: get }), ApiError, isOffline, unwrap }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ createSupabaseServer: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const PETER = '00000000-0000-4000-8000-000000000003';
const GRACE = '00000000-0000-4000-8000-000000000005';

function form(email: string): FormData {
  const f = new FormData();
  f.set('personId', PETER);
  f.set('email', email);
  return f;
}

function failure(status: number, code: string, details?: Record<string, unknown>): Reply {
  return { error: { error: { code, message: 'x', details } }, response: new Response(null, { status }) };
}

describe('sendInvitation', () => {
  beforeEach(() => {
    put.mockReset();
    get.mockReset();
  });

  it('E01-REQ-06: a 502 email_not_sent reply offers Try again with the typed address, not the offline banner', async () => {
    put.mockResolvedValue(failure(502, 'email_not_sent'));
    expect(await sendInvitation({ kind: 'idle' }, form('peter@example.com'))).toEqual({ kind: 'notSent', email: 'peter@example.com' });
  });

  it('E01-REQ-32: a 503 database_unavailable reply reads as offline', async () => {
    put.mockResolvedValue(failure(503, 'database_unavailable'));
    expect(await sendInvitation({ kind: 'idle' }, form('peter@example.com'))).toEqual({ kind: 'offline', email: 'peter@example.com' });
  });

  it('E01-REQ-05: email_in_use names the holder and keeps the typed address', async () => {
    put.mockResolvedValue(failure(409, 'email_in_use', { personId: GRACE }));
    get.mockResolvedValue({ data: { firstName: 'Grace', middleName: 'Ann', lastName: 'Lim' }, response: new Response(null, { status: 200 }) });
    expect(await sendInvitation({ kind: 'idle' }, form('grace@example.com'))).toEqual({
      kind: 'inUse',
      holderId: GRACE,
      holderName: 'Grace Ann Lim',
      email: 'grace@example.com',
    });
  });

  it('E01-REQ-04: a sent invitation reports the address', async () => {
    put.mockResolvedValue({ data: { status: 'invited', email: 'peter@example.com' }, response: new Response(null, { status: 200 }) });
    expect(await sendInvitation({ kind: 'idle' }, form(' Peter@Example.com '))).toEqual({ kind: 'sent', email: 'peter@example.com' });
  });

  it('E01-OQ-5: a person who stopped counting as living is refused as such, not as a bad address', async () => {
    put.mockResolvedValue(failure(422, 'invalid_field', { field: 'id' }));
    expect(await sendInvitation({ kind: 'idle' }, form('peter@example.com'))).toEqual({
      kind: 'refused',
      message: 'Only a living person can be invited.',
      email: 'peter@example.com',
    });
  });

  it('a refused address asks to check it', async () => {
    put.mockResolvedValue(failure(422, 'invalid_field', { field: 'email' }));
    expect(await sendInvitation({ kind: 'idle' }, form('peter@example'))).toEqual({
      kind: 'refused',
      message: 'Check the email address.',
      email: 'peter@example',
    });
  });
});
