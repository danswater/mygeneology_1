import { expect, test } from '@playwright/test';
import { messagesTo } from '../support/mailpit';
import { watchSupabase } from '../support/network';
import { query, resetStack } from '../support/reset';
import { signIn, signOut } from '../support/signIn';
import { ADMIN_EMAIL, API_URL } from '../support/stack';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await resetStack();
});

test('E01-REQ-01, AD-15: another address gets the same reply and no email', async ({ page, request }) => {
  const other = 'peter.santos@example.test';
  await page.goto('/sign-in');
  await expect(page.getByText('The Reyes family record')).toBeVisible();
  await page.getByLabel('Your email').fill(other);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(page.getByText('If this address is invited, a sign-in link is on its way.')).toBeVisible();
  await expect(page.getByText('ask Tita Marie for an invitation')).toBeVisible();

  const reply = await request.post(`${API_URL}/sign-in-requests`, { data: { email: other } });
  expect(reply.status()).toBe(202);
  expect(await reply.text()).toBe('');
  await page.waitForTimeout(3000);
  expect(await messagesTo(other)).toHaveLength(0);
  expect(await query('select 1 from app_admin')).toHaveLength(0);
});

test('E01-REQ-02, Add yourself first: the admin signs in, adds herself, and lands on her profile next time', async ({ page, request }) => {
  const supabase = watchSupabase(page);
  await signIn(page, ADMIN_EMAIL);
  await expect(page.getByRole('heading', { name: 'Add yourself first, then your family.' })).toBeVisible();

  const admins = await query<{ email: string }>('select email from app_admin');
  expect(admins).toEqual([{ email: ADMIN_EMAIL }]);
  const token = await sessionToken(page);
  const me = await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${token}` } });
  expect(await me.json()).toEqual({ role: 'admin' });

  await page.getByRole('link', { name: 'Add yourself' }).click();
  await expect(page.getByRole('heading', { name: 'Add yourself' })).toBeVisible();
  await page.getByLabel('First name').fill('Maria');
  await page.getByLabel('Last name').fill('Reyes');
  await page.getByLabel('Nickname').fill('Tita Marie');
  await page.getByLabel('Sex').selectOption('female');
  await page.getByLabel('Birth year').fill('1964');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Maria Reyes' })).toBeVisible();
  const profileUrl = page.url();

  await signOut(page);
  await signIn(page, ADMIN_EMAIL);
  await expect(page).toHaveURL(profileUrl);
  await expect(page.getByRole('heading', { level: 1, name: 'Maria Reyes' })).toBeVisible();
  const me2 = await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${await sessionToken(page)}` } });
  expect((await me2.json()).personId).toBe(profileUrl.split('/').pop());
  expect(await query('select 1 from app_admin')).toHaveLength(1);
  expect(supabase.forbidden()).toEqual([]);
});

test('INV-2: a signed-out visitor sees the Sign in page and the API returns no person data', async ({ page, request }) => {
  const [person] = await query<{ id: string }>('select id from person limit 1');
  expect(person).toBeDefined();
  await page.goto(`/people/${person?.id}`);
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible();
  await expect(page.getByText('Maria')).toHaveCount(0);

  const reply = await request.get(`${API_URL}/people/${person?.id}`);
  expect(reply.status()).toBe(404);
  expect(await reply.json()).toEqual({ error: { code: 'not_found', message: 'Not found.' } });
});

// The session cookie holds the Supabase access token, which the web passes on to the API.
async function sessionToken(page: import('@playwright/test').Page): Promise<string> {
  const cookies = await page.context().cookies();
  const parts = cookies
    .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.value)
    .join('');
  const raw = parts.startsWith('base64-') ? Buffer.from(parts.slice(7), 'base64url').toString('utf8') : decodeURIComponent(parts);
  return (JSON.parse(raw) as { access_token: string }).access_token;
}
