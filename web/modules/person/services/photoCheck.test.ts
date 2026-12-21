import { describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES, photoProblem } from '@/modules/person/services/photoCheck';

const bytes = (...values: (number | string)[]): Uint8Array =>
  new Uint8Array(values.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])));

describe('photoProblem', () => {
  it.each([
    ['jpeg', bytes(0xff, 0xd8, 0xff, 0xe0), undefined],
    ['png', bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a), undefined],
    ['heic', bytes(0, 0, 0, 0x18, 'ftypheic'), undefined],
    ['mif1 listing heic', bytes(0, 0, 0, 0x18, 'ftypmif1', 0, 0, 0, 0, 'heic'), undefined],
    ['mif1 listing avif', bytes(0, 0, 0, 0x1c, 'ftypmif1', 0, 0, 0, 0, 'mif1avifmiaf'), 'wrong_type'],
    ['msf1 listing avis', bytes(0, 0, 0, 0x18, 'ftypmsf1', 0, 0, 0, 0, 'avis'), 'wrong_type'],
    ['gif', bytes('GIF89a'), 'wrong_type'],
    ['empty', bytes(), 'wrong_type'],
  ])('judges a %s by its bytes', (_name, head, expected) => {
    expect(photoProblem(1000, head)).toBe(expected);
  });

  it('refuses a photo over 20 MB', () => {
    expect(photoProblem(MAX_PHOTO_BYTES + 1, bytes(0xff, 0xd8, 0xff))).toBe('too_large');
  });
});
