/** The photo limits, checked early in the browser; the API decides (E01-REQ-14, AD-18). */
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

export type PhotoReason = 'too_large' | 'wrong_type' | 'unreadable';

export const PHOTO_MESSAGES: Record<PhotoReason, string> = {
  too_large: 'This photo is over 20 MB. Choose a smaller one.',
  wrong_type: "This file isn't a JPEG, PNG or HEIC photo.",
  unreadable: "This photo can't be opened. Try another one.",
};

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'];

/** Judges a photo by its size and first bytes, never its name. */
export function photoProblem(size: number, head: Uint8Array): PhotoReason | undefined {
  if (size > MAX_PHOTO_BYTES) {
    return 'too_large';
  }
  return photoType(head) ? undefined : 'wrong_type';
}

export function photoType(head: Uint8Array): 'jpeg' | 'png' | 'heic' | undefined {
  const at = (i: number): number => head[i] ?? -1;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) {
    return 'jpeg';
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, i) => at(i) === byte)) {
    return 'png';
  }
  const text = (from: number, to: number): string => String.fromCharCode(...head.slice(from, to));
  if (head.length >= 12 && text(4, 8) === 'ftyp' && HEIC_BRANDS.includes(text(8, 12)) && !listsAvif(head)) {
    return 'heic';
  }
  return undefined;
}

/** Bytes to read from a file's start: enough for the ftyp box's brands. */
export const PHOTO_HEAD_BYTES = 64;

// A file whose ftyp box lists avif or avis among its compatible brands is AVIF, not HEIC.
function listsAvif(head: Uint8Array): boolean {
  const size = Math.min(((head[0] ?? 0) << 24) | ((head[1] ?? 0) << 16) | ((head[2] ?? 0) << 8) | (head[3] ?? 0), head.length);
  for (let i = 16; i + 4 <= size; i += 4) {
    const brand = String.fromCharCode(...head.slice(i, i + 4));
    if (brand === 'avif' || brand === 'avis') {
      return true;
    }
  }
  return false;
}

export function isPhotoReason(value: unknown): value is PhotoReason {
  return value === 'too_large' || value === 'wrong_type' || value === 'unreadable';
}
