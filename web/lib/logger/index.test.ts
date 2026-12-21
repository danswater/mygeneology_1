import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@/lib/logger';

describe('logger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes ids and codes only', () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      writes.push(String(chunk));
      return true;
    });
    const fields = { domain: 'person', context: 'loadPerson', personId: 'p-1', code: 'not_found', firstName: 'Remedios' };
    logger.error(fields);
    const entry = JSON.parse(writes[0] ?? '{}') as Record<string, unknown>;
    expect(entry).toMatchObject({ level: 'error', domain: 'person', context: 'loadPerson', personId: 'p-1', code: 'not_found' });
    expect(writes[0]).not.toContain('Remedios');
  });
});
