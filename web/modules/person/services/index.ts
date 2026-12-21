import 'server-only';
import { api, unwrap } from '@/lib/api/server';
import type { components } from '@/lib/api';

export type Person = components['schemas']['Person'];

/** One person, shaped for the viewer by the Go API (AD-3). */
export async function loadPerson(id: string): Promise<Person> {
  const client = await api();
  return unwrap(await client.GET('/people/{id}', { params: { path: { id } } }));
}
