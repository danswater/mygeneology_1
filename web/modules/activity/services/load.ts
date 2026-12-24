import 'server-only';
import { api, unwrap } from '@/lib/api/server';
import type { Activity } from './index';

/** This month's measures (admin only). */
export async function loadActivity(): Promise<Activity> {
  const client = await api();
  return unwrap(await client.GET('/activity'));
}
