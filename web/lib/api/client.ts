import 'server-only';
import createClient from 'openapi-fetch';
import { apiAudience, apiUrl } from '@/lib/env';
import { logger } from '@/lib/logger';
import { accessToken } from '@/lib/supabase';
import { serviceIdentityToken } from './identity';
import type { components, paths } from './schema.gen';

type ErrorBody = components['schemas']['Error']['error'];

/** An error reply from the Go API, in its one shape. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: Record<string, unknown>;
  /** The API's plain-language message, safe to show to the admin. */
  readonly apiMessage: string;

  constructor(status: number, body: ErrorBody | undefined) {
    super(body?.code ?? 'internal');
    this.apiMessage = body?.message ?? '';
    this.code = body?.code ?? (status === 503 ? 'database_unavailable' : 'internal');
    this.status = status;
    this.details = body?.details ?? {};
  }
}

/** True when the record can't be reached: the database or the API is down (E01-REQ-32). */
export function isOffline(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'database_unavailable' || error.status >= 502);
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'not_found';
}

/**
 * A typed client for the Go API, called from the server only. It passes on the
 * signed-in person's Supabase token, and on Cloud Run the web service's own
 * identity token, which Cloud Run checks before the API sees the call (AD-12).
 * A network or identity failure reads as offline.
 */
export async function api() {
  const token = await accessToken();
  return createClient<paths>({
    baseUrl: apiUrl(),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
    fetch: async (request) => {
      try {
        const identity = await serviceIdentityToken(apiAudience());
        if (identity) {
          request.headers.set('X-Serverless-Authorization', `Bearer ${identity}`);
        }
        return await fetch(request);
      } catch {
        logger.warn({ domain: 'api', context: 'fetch', code: 'api_unreachable' });
        return new Response(JSON.stringify({ error: { code: 'database_unavailable', message: 'Unreachable.' } }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    },
  });
}

/** Throws the reply's ApiError when there is one, else returns its data. */
export function unwrap<T>(reply: { data?: T; error?: unknown; response: Response }): T {
  if (reply.error !== undefined || reply.data === undefined) {
    const body = (reply.error as { error?: ErrorBody } | undefined)?.error;
    throw new ApiError(reply.response.status, body);
  }
  return reply.data;
}
