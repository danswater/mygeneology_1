import { stack } from './stack';

const BUCKET = 'person-photos';

/** Object names stored for one person, read with the local secret key. */
export async function storedPhotos(personId: string): Promise<string[]> {
  const s = stack();
  const reply = await fetch(`${s.API_URL}/storage/v1/object/list/${BUCKET}`, {
    method: 'POST',
    headers: { apikey: s.SECRET_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: personId, limit: 100 }),
  });
  const items = (await reply.json()) as { name: string }[];
  return items.map((item) => `${personId}/${item.name}`).sort();
}

export async function download(path: string): Promise<Uint8Array> {
  const s = stack();
  const reply = await fetch(`${s.API_URL}/storage/v1/object/${BUCKET}/${path}`, { headers: { apikey: s.SECRET_KEY } });
  return new Uint8Array(await reply.arrayBuffer());
}

/** Width and height from a JPEG's start-of-frame marker. */
export function jpegSize(data: Uint8Array): { width: number; height: number } {
  if (data[0] !== 0xff || data[1] !== 0xd8) {
    throw new Error('not a JPEG');
  }
  let i = 2;
  while (i < data.length) {
    if (data[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = data[i + 1] ?? 0;
    const length = ((data[i + 2] ?? 0) << 8) + (data[i + 3] ?? 0);
    if (marker >= 0xc0 && marker <= 0xc3) {
      const height = ((data[i + 5] ?? 0) << 8) + (data[i + 6] ?? 0);
      const width = ((data[i + 7] ?? 0) << 8) + (data[i + 8] ?? 0);
      return { width, height };
    }
    i += 2 + length;
  }
  throw new Error('no frame marker');
}

/** True when the JPEG holds an EXIF, XMP or ICC block, or any GPS bytes. */
export function hasMetadata(data: Uint8Array): boolean {
  const text = Buffer.from(data).toString('latin1');
  return ['Exif', 'http://ns.adobe.com/xap', 'ICC_PROFILE', 'GPS', 'TestCamera'].some((needle) => text.includes(needle));
}

/** Signs a link to one object the way the API does, with a chosen lifetime in seconds. */
export async function signLink(path: string, expiresIn: number): Promise<string> {
  const s = stack();
  const reply = await fetch(`${s.API_URL}/storage/v1/object/sign/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { apikey: s.SECRET_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn }),
  });
  const { signedURL } = (await reply.json()) as { signedURL: string };
  return `${s.API_URL}/storage/v1${signedURL}`;
}
