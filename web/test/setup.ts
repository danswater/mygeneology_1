import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

vi.mock('server-only', () => ({}));

if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn();
}

afterEach(() => {
  cleanup();
});
