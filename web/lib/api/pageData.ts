import 'server-only';
import { notFound } from 'next/navigation';
import { isNotFound, isOffline } from './client';

export type PageData<T> = { kind: 'ok'; data: T } | { kind: 'offline' };

/**
 * Loads a page's data: a missing or forbidden record shows the Not available
 * page (INV-2); an unreachable record shows the Offline page (E01-REQ-32).
 */
export async function pageData<T>(load: () => Promise<T>): Promise<PageData<T>> {
  try {
    return { kind: 'ok', data: await load() };
  } catch (error) {
    if (isOffline(error)) {
      return { kind: 'offline' };
    }
    if (isNotFound(error)) {
      notFound();
    }
    throw error;
  }
}
