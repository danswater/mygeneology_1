import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { watchSupabase } from '../support/network';
import { query, resetStack } from '../support/reset';
import { signIn } from '../support/signIn';
import { ADMIN_EMAIL } from '../support/stack';
import { download, hasMetadata, jpegSize, signLink, storedPhotos } from '../support/storage';

test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
let supabase: ReturnType<typeof watchSupabase>;

test.beforeAll(async ({ browser, contextOptions }) => {
  await resetStack();
  context = await browser.newContext(contextOptions);
  page = await context.newPage();
  supabase = watchSupabase(page);
  await signIn(page, ADMIN_EMAIL);
});

test.afterAll(async () => {
  await context.close();
});

const personId = (): string => new URL(page.url()).pathname.split('/')[2] ?? '';

async function openAddPerson(): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Add a person' }).click();
  await expect(page.getByRole('heading', { name: 'Add a person' })).toBeVisible();
  // Opened from the add page itself, the form clears once the new visit arrives.
  await expect(page.getByLabel('First name')).toHaveValue('');
  await expect(page.getByLabel('Death year')).toHaveValue('');
}

test('E01-REQ-09, E01-REQ-43, AD-18: add Lola with every field but sex and an iPhone photo', async () => {
  await openAddPerson();
  await page.getByLabel('Photo file').setInputFiles(path.join(__dirname, '..', 'support', 'rotated-gps.heic'));
  await page.getByLabel('First name').fill('Remedios');
  await page.getByLabel('Middle name').fill('Cruz');
  await page.getByLabel('Last name').fill('Reyes');
  await page.getByLabel('Nickname').fill('Lola Medy');
  await page.getByLabel('Birth year').fill('1941');
  await page.getByLabel('About — the year is a guess').first().check();
  await page.getByLabel('Living?').selectOption('living');
  await page.getByLabel('Street address').fill('Purok 3, Dao District');
  await page.getByLabel('City').fill('Tagbilaran');
  await page.getByLabel('Country').fill('Philippines');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Remedios Cruz Reyes' })).toBeVisible();
  await expect(page.getByText('“Lola Medy”')).toBeVisible();
  await expect(page.getByText('Born about 1941')).toBeVisible();
  await expect(page.getByText('Lives in Tagbilaran, Philippines')).toBeVisible();
  await expect(page.getByText('Purok 3, Dao District')).toBeVisible();
  await expect(page.getByText('Sex: Unknown')).toBeVisible();
  await expect(page.getByText('Living', { exact: true })).toBeVisible();

  // The photo shows upright: the phone held it rotated 90°, so it is taller than wide.
  const photo = page.getByRole('img', { name: 'Remedios Cruz Reyes' });
  await expect(photo).toBeVisible();
  const size = await photo.evaluate((img: HTMLImageElement) => ({ w: img.naturalWidth, h: img.naturalHeight }));
  expect(size.h).toBeGreaterThan(size.w);

  const [row] = await query<{ sex: string; birth_year: number; birth_month: number | null; birth_day: number | null; birth_about: boolean }>(
    'select sex, birth_year, birth_month, birth_day, birth_about from person where id = $1',
    [personId()],
  );
  expect(row).toEqual({ sex: 'unknown', birth_year: 1941, birth_month: null, birth_day: null, birth_about: true });
});

test('AD-18: storage holds only two upright, metadata-free JPEGs at 1200 and 240 px', async () => {
  const id = personId();
  const files = await storedPhotos(id);
  expect(files).toHaveLength(2);
  const large = files.find((f) => f.endsWith('-large.jpg'));
  const thumb = files.find((f) => f.endsWith('-thumb.jpg'));
  expect(large && thumb).toBeTruthy();
  const largeData = await download(large ?? '');
  const thumbData = await download(thumb ?? '');
  expect(jpegSize(largeData)).toEqual({ width: 675, height: 1200 });
  expect(jpegSize(thumbData)).toEqual({ width: 135, height: 240 });
  expect(hasMetadata(largeData)).toBe(false);
  expect(hasMetadata(thumbData)).toBe(false);
});

test('AD-18: the photo is a signed link that expires after 1 hour', async () => {
  const src = await page.getByRole('img', { name: 'Remedios Cruz Reyes' }).getAttribute('src');
  expect(src).toContain('/storage/v1/object/sign/person-photos/');
  const token = new URL(src ?? '').searchParams.get('token') ?? '';
  const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8')) as { exp: number; iat: number };
  expect(claims.exp - claims.iat).toBe(3600);
  const reply = await fetch(src ?? '');
  expect(reply.status).toBe(200);
  expect(reply.headers.get('content-type')).toBe('image/jpeg');

  // The same object, signed the same way with a 1-second life, is refused once it expires.
  const objectPath = new URL(src ?? '').pathname.split('/object/sign/person-photos/')[1] ?? '';
  const shortLived = await signLink(decodeURIComponent(objectPath), 1);
  expect((await fetch(shortLived)).status).toBe(200);
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const expired = await fetch(shortLived);
  expect(expired.ok).toBe(false);
  expect(expired.headers.get('content-type')).not.toBe('image/jpeg');
});

test('E01-REQ-10: partial birth dates are stored apart and shown as written', async () => {
  const id = personId();
  const cases = [
    { month: '', day: '', about: true, shown: 'Born about 1941', stored: [1941, null, null, true] },
    { month: '3', day: '', about: false, shown: 'Born March 1941', stored: [1941, 3, null, false] },
    { month: '3', day: '12', about: false, shown: 'Born 12 March 1941', stored: [1941, 3, 12, false] },
  ];
  for (const c of cases) {
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit person' })).toBeVisible();
    await page.getByLabel('Birth month').selectOption(c.month);
    await page.getByLabel('Birth day').fill(c.day);
    await page.getByLabel('About — the year is a guess').first().setChecked(c.about);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(c.shown, { exact: true })).toBeVisible();
    const [row] = await query<{ y: number; m: number | null; d: number | null; a: boolean }>(
      'select birth_year y, birth_month m, birth_day d, birth_about a from person where id = $1',
      [id],
    );
    expect([row?.y, row?.m, row?.d, row?.a]).toEqual(c.stored);
  }
});

test('E01-REQ-12: death before birth is refused with a banner, both dates outlined, nothing saved', async () => {
  const before = await query('select id from person');
  await openAddPerson();
  await page.getByLabel('First name').fill('Tomas');
  await page.getByLabel('Last name').fill('Reyes');
  await page.getByLabel('Birth year').fill('1950');
  await page.getByLabel('Death year').fill('1940');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'death date' })).toHaveText('The death date is before the birth date. Check both dates.');
  await expect(page.getByLabel('Birth year')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Death year')).toHaveAttribute('aria-invalid', 'true');
  expect(await query('select id from person')).toHaveLength(before.length);
});

test('E01-REQ-13, AD-17: a second Richard Santos born 1969 gets the warning, then keep adding saves', async () => {
  await openAddPerson();
  await page.getByLabel('First name').fill('Richard');
  await page.getByLabel('Last name').fill('Santos');
  await page.getByLabel('Sex').selectOption('male');
  await page.getByLabel('Birth year').fill('1969');
  await page.getByLabel('Birth month').selectOption('2');
  await page.getByLabel('Birth day').fill('2');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Richard Santos' })).toBeVisible();
  const firstRichard = personId();

  await openAddPerson();
  await page.getByLabel('First name').fill('richard');
  await page.getByLabel('Last name').fill('Santós');
  await page.getByLabel('Birth year').fill('1969');
  await page.getByRole('button', { name: 'Save' }).click();
  const banner = page.getByRole('alert').filter({ hasText: 'Possible duplicate' });
  await expect(banner).toContainText('Possible duplicate: Richard Santos, born 1969, is already in the family record.');
  await expect(banner.getByRole('link', { name: 'Open his profile' })).toHaveAttribute('href', `/people/${firstRichard}`);
  expect(await query("select id from person where first_name ilike 'richard'")).toHaveLength(1);

  await banner.getByRole('button', { name: 'keep adding' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'richard Santós' })).toBeVisible();
  expect(await query("select id from person where first_name ilike 'richard'")).toHaveLength(2);

  await page.goto(`/people/${firstRichard}`);
  await expect(page.getByText('Born 2 February 1969')).toBeVisible();
});

test('E01-REQ-15: every field of Richard can be changed and shows on his profile', async () => {
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('First name').fill('Ricardo');
  await page.getByLabel('Middle name').fill('Lim');
  await page.getByLabel('Last name').fill('Santos-Reyes');
  await page.getByLabel('Nickname').fill('Chard');
  await page.getByLabel('Sex').selectOption('unknown');
  await page.getByLabel('Birth year').fill('1968');
  await page.getByLabel('Birth month').selectOption('12');
  await page.getByLabel('Birth day').fill('30');
  await page.getByLabel('Death year').fill('2025');
  await expect(page.getByLabel('Living?')).toHaveValue('deceased');
  await page.getByLabel('Death month').selectOption('6');
  await page.getByLabel('About — the year is a guess').nth(1).check();
  await page.getByLabel('Street address').fill('12 Rose St');
  await page.getByLabel('City').fill('Melbourne');
  await page.getByLabel('Country').fill('Australia');
  await page.getByLabel('Photo file').setInputFiles(path.join(__dirname, '..', 'support', 'rotated-gps.heic'));
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Ricardo Lim Santos-Reyes' })).toBeVisible();
  await expect(page.getByText('“Chard”')).toBeVisible();
  await expect(page.getByText('Born 30 December 1968')).toBeVisible();
  await expect(page.getByText('Died about June 2025')).toBeVisible();
  await expect(page.getByText('Lived in Melbourne, Australia')).toBeVisible();
  await expect(page.getByText('12 Rose St')).toBeVisible();
  await expect(page.getByText('Sex: Unknown')).toBeVisible();
  await expect(page.getByText('Deceased', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Ricardo Lim Santos-Reyes' })).toBeVisible();
});

test('AD-2: the browser made no Supabase request but signed person-photos links', () => {
  expect(supabase.forbidden()).toEqual([]);
});
