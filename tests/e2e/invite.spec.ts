import path from 'node:path';
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { messagesTo, newSignInLink } from '../support/mailpit';
import { watchSupabase } from '../support/network';
import { query, resetStack } from '../support/reset';
import { signIn, signOut } from '../support/signIn';
import { ADMIN_EMAIL, API_URL } from '../support/stack';

// Story S3: Peter is invited and sees his family safely, with an invented family.
test.describe.configure({ mode: 'serial' });

const PETER_EMAIL = 'peter@example.test';
const PETER_NEW_EMAIL = 'peter.new@example.test';
const MIA_EMAIL = 'mia@example.test';
const LOCK = 'Full birth date is private while living';

let admin: Page;
let adminContext: BrowserContext;
let peter: Page;
let peterContext: BrowserContext;
const ids: Record<string, string> = {};
// The invitation email's link, opened on Peter's phone.
let invitationLink = '';

type Seed = {
  key: string;
  first: string;
  last?: string;
  nickname?: string;
  sex: 'male' | 'female' | 'unknown';
  status: 'living' | 'deceased' | 'unknown';
  birth?: [number, number?, number?];
  death?: [number, number, number];
  line?: string;
  city?: string;
};

const PEOPLE: Seed[] = [
  { key: 'ando', first: 'Fernando', last: 'Reyes', nickname: 'Lolo Ando', sex: 'male', status: 'deceased', birth: [1915, 5, 3], death: [1990, 1, 20], line: '2 Rizal St', city: 'Loay' },
  { key: 'medy', first: 'Remedios', last: 'Reyes', nickname: 'Lola Medy', sex: 'female', status: 'living', birth: [1941, 6, 14], line: '7 Gallares St', city: 'Tagbilaran' },
  { key: 'richard', first: 'Richard', last: 'Santos', sex: 'male', status: 'living', birth: [1969, 2, 2], line: '9 Gallares St', city: 'Tagbilaran' },
  { key: 'ana', first: 'Ana', last: 'Villa', sex: 'female', status: 'living', birth: [1972] },
  { key: 'peter', first: 'Peter', last: 'Santos', sex: 'male', status: 'living', birth: [1998, 3, 12], line: '14 Mabini St', city: 'Tagbilaran' },
  { key: 'grace', first: 'Grace', last: 'Lim', sex: 'female', status: 'living', birth: [1975] },
  { key: 'mia', first: 'Mia', last: 'Santos', sex: 'female', status: 'living', birth: [2003] },
  { key: 'rosa', first: 'Rosa', last: 'Reyes', sex: 'female', status: 'unknown', birth: [1910] },
];

test.beforeAll(async ({ browser, contextOptions }) => {
  await resetStack();
  for (const p of PEOPLE) {
    const [row] = await query<{ id: string }>(
      `insert into person (first_name, last_name, nickname, sex, living_status, birth_year, birth_month, birth_day,
         death_year, death_month, death_day, address_line, city, country)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id`,
      [
        p.first, p.last ?? null, p.nickname ?? null, p.sex, p.status,
        p.birth?.[0] ?? null, p.birth?.[1] ?? null, p.birth?.[2] ?? null,
        p.death?.[0] ?? null, p.death?.[1] ?? null, p.death?.[2] ?? null,
        p.line ?? null, p.city ?? null, p.city ? 'Philippines' : null,
      ],
    );
    ids[p.key] = row?.id ?? '';
  }
  for (const [parent, child] of [['ando', 'richard'], ['medy', 'richard'], ['richard', 'peter'], ['ana', 'peter']]) {
    await query('insert into parent_link (parent_id, child_id, kind) values ($1, $2, $3)', [ids[parent], ids[child], 'biological']);
  }
  // Grace already holds her address (E01-REQ-05).
  await query('insert into relative (person_id, email) values ($1, $2)', [ids.grace, 'grace@example.test']);
  adminContext = await browser.newContext(contextOptions);
  admin = await adminContext.newPage();
  await signIn(admin, ADMIN_EMAIL);
  ({ context: peterContext, page: peter } = await newPhone(browser, contextOptions));
});

test.afterAll(async () => {
  await adminContext.close();
  await peterContext.close();
});

async function newPhone(browser: Browser, options: object): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext(options);
  return { context, page: await context.newPage() };
}

test('Living people only: Invite shows on living people and not on Lolo Ando or Rosa', async () => {
  await admin.goto(`/people/${ids.peter}`);
  await expect(admin.getByRole('link', { name: 'Invite' })).toBeVisible();
  for (const key of ['ando', 'rosa']) {
    await admin.goto(`/people/${ids[key]}`);
    await expect(admin.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(admin.getByRole('link', { name: 'Invite' })).toHaveCount(0);
  }
  await admin.goto(`/people/${ids.ando}/invite`);
  await expect(admin.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
});

test('E01-REQ-05: an address another relative holds is refused, naming her', async () => {
  await admin.goto(`/people/${ids.mia}/invite`);
  await admin.getByLabel("Mia's email").fill('GRACE@example.test');
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('alert').filter({ hasText: 'Grace Lim' })).toHaveText('Grace Lim already uses this email address. Each relative needs their own.');
  expect(await query('select 1 from relative where person_id = $1', [ids.mia])).toHaveLength(0);
});

test('E01-REQ-04, Access card: the admin invites Peter from his profile and one invitation email arrives', async () => {
  const known = new Set((await messagesTo(PETER_EMAIL)).map((m) => m.ID));
  await admin.goto(`/people/${ids.peter}`);
  await admin.getByRole('link', { name: 'Invite' }).click();
  await expect(admin.getByRole('heading', { name: 'Invite Peter Santos' })).toBeVisible();
  await expect(admin.getByText("Peter can't sign in yet. Send an invitation to give access.")).toBeVisible();
  await admin.getByLabel("Peter's email").fill(PETER_EMAIL);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Invitation sent' })).toHaveText(`Invitation sent to ${PETER_EMAIL}.`);
  await expect(admin.getByText("Peter is invited and hasn't signed in yet.")).toBeVisible();
  // The date is today's in the admin's own time zone, filled in by the browser.
  const today = await admin.evaluate(() => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
  await expect(admin.getByText(`Invited as ${PETER_EMAIL} on ${today}.`)).toBeVisible();

  const link = await newSignInLink(PETER_EMAIL, known, 10_000);
  expect(link).toContain('type=invite');
  const subjects = (await messagesTo(PETER_EMAIL)).filter((m) => !known.has(m.ID));
  expect(subjects).toHaveLength(1);
  invitationLink = link ?? '';
});

test('AD-15: Mia, invited but never opening her invitation, asks for a link on the sign-in page and gets one', async ({ browser, contextOptions }) => {
  const known = new Set((await messagesTo(MIA_EMAIL)).map((m) => m.ID));
  await admin.goto(`/people/${ids.mia}/invite`);
  await admin.getByLabel("Mia's email").fill(MIA_EMAIL);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Invitation sent' })).toBeVisible();
  // Her invitation email arrives first and is ignored, so the link she signs
  // in with can only come from the sign-in page.
  expect(await newSignInLink(MIA_EMAIL, known, 10_000)).toContain('type=invite');

  const phone = await newPhone(browser, contextOptions);
  await signIn(phone.page, MIA_EMAIL);
  await expect(phone.page).toHaveURL(new RegExp(`/people/${ids.mia}$`));
  await expect(phone.page.getByText('This is you')).toBeVisible();
  expect((await messagesTo(MIA_EMAIL)).filter((m) => !known.has(m.ID))).toHaveLength(2);
  await phone.context.close();
});

test('AD-7, E01-REQ-07, E01-REQ-28: Peter opens the invitation, taps Sign in and lands on his own profile in full', async ({ request }) => {
  const supabase = watchSupabase(peter);
  await peter.goto(invitationLink);
  await expect(peter.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(peter.getByRole('button')).toHaveText(['Sign in']);
  await peter.getByRole('button', { name: 'Sign in' }).click();
  await peter.waitForURL(`**/people/${ids.peter}`);
  await expect(peter.getByRole('heading', { level: 1, name: 'Peter Santos' })).toBeVisible();
  await expect(peter.getByText('This is you')).toBeVisible();
  await expect(peter.getByText('Born 12 March 1998')).toBeVisible();
  await expect(peter.getByText('Lives in Tagbilaran, Philippines')).toBeVisible();
  await expect(peter.getByText('14 Mabini St')).toBeVisible();
  await expect(peter.getByText(LOCK)).toHaveCount(0);

  const me = await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${await sessionToken(peter)}` } });
  expect(await me.json()).toEqual({ role: 'relative', personId: ids.peter });
  expect(supabase.forbidden()).toEqual([]);

  await admin.goto(`/people/${ids.peter}/invite`);
  await expect(admin.getByText('Peter has signed in and can open MyGeneology.')).toBeVisible();
});

test('INV-1, INV-7, lock line: Peter opens his father and Lola Medy through the Family card', async () => {
  await peter.goto(`/people/${ids.peter}`);
  await peter.getByRole('region', { name: 'Parents' }).getByRole('link', { name: 'Richard, Father' }).click();
  await expect(peter.getByRole('heading', { level: 1, name: 'Richard Santos' })).toBeVisible();
  await expect(peter.getByText('Born 1969', { exact: true })).toBeVisible();
  await expect(peter.getByText(LOCK)).toBeVisible();
  await expect(peter.getByText('Lives in Tagbilaran, Philippines')).toBeVisible();
  await expect(peter.getByText('9 Gallares St')).toHaveCount(0);

  await peter.getByRole('region', { name: 'Parents' }).getByRole('link', { name: 'Lola Medy, Mother' }).click();
  await expect(peter.getByRole('heading', { level: 1, name: 'Remedios Reyes' })).toBeVisible();
  await expect(peter.getByText('Born 1941', { exact: true })).toBeVisible();
  await expect(peter.getByText(LOCK)).toBeVisible();
  await expect(peter.getByText('Lives in Tagbilaran, Philippines')).toBeVisible();
  await expect(peter.getByText('7 Gallares St')).toHaveCount(0);
});

test('E01-REQ-29, INV-7: Peter opens Lolo Ando and sees both full dates and only the town', async () => {
  await peter.goto(`/people/${ids.richard}`);
  await peter.getByRole('region', { name: 'Parents' }).getByRole('link', { name: 'Lolo Ando, Father' }).click();
  await expect(peter.getByRole('heading', { level: 1, name: 'Fernando Reyes' })).toBeVisible();
  await expect(peter.getByText('Born 3 May 1915')).toBeVisible();
  await expect(peter.getByText('Died 20 January 1990')).toBeVisible();
  await expect(peter.getByText('Lived in Loay, Philippines')).toBeVisible();
  await expect(peter.getByText('2 Rizal St')).toHaveCount(0);
  await expect(peter.getByText(LOCK)).toHaveCount(0);
});

test('Lock line and E01-REQ-31: Ana, recorded with a year only and no address', async () => {
  await peter.goto(`/people/${ids.ana}`);
  await expect(peter.getByText('Born 1972', { exact: true })).toBeVisible();
  await expect(peter.getByText(LOCK)).toBeVisible();
  await expect(peter.getByText(/Lives in/)).toHaveCount(0);
});

test("Relative's actions, menu and admin pages: Peter sees no Edit or Invite, and admin pages are not available", async () => {
  await peter.goto(`/people/${ids.medy}`);
  await expect(peter.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(peter.getByRole('link', { name: 'Edit' })).toHaveCount(0);
  await expect(peter.getByRole('link', { name: 'Invite' })).toHaveCount(0);
  await expect(peter.getByText('Living', { exact: true })).toHaveCount(0);
  await peter.getByRole('button', { name: 'Menu' }).click();
  await expect(peter.getByRole('dialog', { name: 'Menu' }).getByRole('link')).toHaveCount(0);
  await expect(peter.getByRole('dialog', { name: 'Menu' }).getByRole('button')).toHaveText(['Sign out']);
  await peter.keyboard.press('Escape');

  for (const page of ['/people/new', `/people/${ids.medy}/edit`, `/people/${ids.medy}/family`, `/people/${ids.medy}/invite`]) {
    await peter.goto(page);
    await expect(peter.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
  }
});

test('Photos for relatives: Peter sees the photo the admin added to his father', async () => {
  await admin.goto(`/people/${ids.richard}/edit`);
  await admin.getByLabel('Photo file').setInputFiles(path.join(__dirname, '..', 'support', 'rotated-gps.heic'));
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByRole('img', { name: 'Richard Santos' })).toBeVisible();

  await peter.goto(`/people/${ids.richard}`);
  const photo = peter.getByRole('img', { name: 'Richard Santos' });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await peter.goto(`/people/${ids.peter}`);
  await expect(peter.getByRole('region', { name: 'Parents' }).getByRole('img', { name: /Richard/ })).toBeVisible();
});

test('AD-15, E01-REQ-03: Peter signs in again from the sign-in page; a stranger gets the same reply and no email', async ({ browser, contextOptions }) => {
  await signOut(peter);
  await signIn(peter, PETER_EMAIL);
  await expect(peter).toHaveURL(new RegExp(`/people/${ids.peter}$`));

  const phone = await newPhone(browser, contextOptions);
  // Peter's link, asked for just after, shows the mail is flowing; by the time
  // it arrives a stranger's email would have too.
  await expectNoEmailWhileOneArrives(phone.page, 'stranger@example.test', PETER_EMAIL);
  await phone.context.close();
});

test('New address replaces the old: Peter.new signs in; the old address gets no link and its session ends', async ({ browser, contextOptions }) => {
  await admin.goto(`/people/${ids.peter}/invite`);
  await admin.getByLabel("Peter's email").fill(PETER_NEW_EMAIL);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Invitation sent' })).toHaveText(`Invitation sent to ${PETER_NEW_EMAIL}.`);
  await expect(admin.getByText("Peter is invited and hasn't signed in yet.")).toBeVisible();

  // Peter's session, signed in with the old address, is refused.
  await peter.goto(`/people/${ids.peter}`);
  await expect(peter.getByRole('heading', { name: "This page isn't available" })).toBeVisible();

  // The old address gets no link, while a known address still gets one.
  const signedOut = await newPhone(browser, contextOptions);
  await expectNoEmailWhileOneArrives(signedOut.page, PETER_EMAIL, MIA_EMAIL);
  await signedOut.context.close();

  const phone = await newPhone(browser, contextOptions);
  await signIn(phone.page, PETER_NEW_EMAIL);
  await expect(phone.page).toHaveURL(new RegExp(`/people/${ids.peter}$`));
  await expect(phone.page.getByText('This is you')).toBeVisible();
  await phone.context.close();
});

/**
 * Asks for a sign-in link for `silent`, then for `control`, and waits for the
 * control's email; by then `silent` must have had no new email. Each request
 * gets the same "Check your email" reply.
 */
async function expectNoEmailWhileOneArrives(page: Page, silent: string, control: string): Promise<void> {
  const silentBefore = new Set((await messagesTo(silent)).map((m) => m.ID));
  const controlBefore = new Set((await messagesTo(control)).map((m) => m.ID));
  for (const email of [silent, control]) {
    await page.goto('/sign-in');
    await page.getByLabel('Your email').fill(email);
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  }
  expect(await newSignInLink(control, controlBefore, 10_000)).toBeTruthy();
  expect((await messagesTo(silent)).filter((m) => !silentBefore.has(m.ID))).toHaveLength(0);
}

// The session cookie holds the Supabase access token, which the web passes on to the API.
async function sessionToken(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const parts = cookies
    .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.value)
    .join('');
  const raw = parts.startsWith('base64-') ? Buffer.from(parts.slice(7), 'base64url').toString('utf8') : decodeURIComponent(parts);
  return (JSON.parse(raw) as { access_token: string }).access_token;
}
