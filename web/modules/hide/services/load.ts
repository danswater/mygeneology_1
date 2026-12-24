import 'server-only';
import { api, unwrap } from '@/lib/api/server';
import type { HiddenPerson } from './index';

/** Hidden people, most recently hidden first (admin only). */
export async function loadHiddenPeople(): Promise<HiddenPerson[]> {
  const client = await api();
  return unwrap(await client.GET('/hidden-people'));
}
