import type { Page } from '@playwright/test';
import { stack } from './stack';

/**
 * Records every browser request to Supabase (AD-2). The only ones allowed are
 * signed photo links from person-photos; signing in is verified on the server.
 */
export function watchSupabase(page: Page): { forbidden: () => string[] } {
  const supabase = new URL(stack().API_URL);
  const seen: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.host === supabase.host || url.hostname.endsWith('.supabase.co')) {
      seen.push(`${request.method()} ${url.pathname}`);
    }
  });
  return {
    forbidden: () => seen.filter((entry) => !/^GET \/storage\/v1\/object\/sign\/person-photos\//.test(entry)),
  };
}
