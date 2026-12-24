import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { query, resetStack } from '../support/reset';
import { expectNoEmailWhileOneArrives, signIn } from '../support/signIn';
import { ADMIN_EMAIL } from '../support/stack';

// Story S4: find anyone, fix anything, with an invented family (story 1.4, Verification).
test.describe.configure({ mode: 'serial' });

const PETER_EMAIL = 'peter@example.com';
const GRACE_EMAIL = 'grace@example.com';
const MIA_EMAIL = 'mia@example.com';

let admin: Page;
let adminContext: BrowserContext;
let peter: Page;
let peterContext: BrowserContext;
// Peter signed in on a second phone, which opens Search after his removal.
let peterTablet: Page;
let peterTabletContext: BrowserContext;
const ids: Record<string, string> = {};

type Seed = { key: string; first: string; middle?: string; last?: string; nickname?: string; sex: 'male' | 'female'; status: 'living' | 'deceased'; birth?: number; death?: number };

const PEOPLE: Seed[] = [
  { key: 'marie', first: 'Marie', last: 'Reyes', nickname: 'Tita Marie', sex: 'female', status: 'living', birth: 1958 },
  { key: 'ando', first: 'Fernando', last: 'Reyes', nickname: 'Lolo Ando', sex: 'male', status: 'deceased', birth: 1915, death: 1990 },
  { key: 'medy', first: 'Remedios', middle: 'Cruz', last: 'Reyes', nickname: 'Lola Medy', sex: 'female', status: 'living', birth: 1941 },
  { key: 'richard', first: 'Richard', last: 'Reyes', sex: 'male', status: 'living', birth: 1969 },
  { key: 'ana', first: 'Ana', sex: 'female', status: 'living', birth: 1972 },
  { key: 'peter', first: 'Peter', last: 'Reyes', sex: 'male', status: 'living', birth: 1998 },
  { key: 'mia', first: 'Mia', last: 'Reyes', sex: 'female', status: 'living', birth: 2001 },
  { key: 'grace', first: 'Grace', sex: 'female', status: 'living' },
  { key: 'luz', first: 'Luz', last: 'Peña', nickname: 'Tita Luz', sex: 'female', status: 'living', birth: 1960 },
  { key: 'duplicate', first: 'Richard', last: 'Reyes', sex: 'male', status: 'living', birth: 1969 },
];

test.beforeAll(async ({ browser, contextOptions }) => {
  await resetStack();
  for (const p of PEOPLE) {
    const [row] = await query<{ id: string }>(
      `insert into person (first_name, middle_name, last_name, nickname, sex, living_status, birth_year, death_year)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [p.first, p.middle ?? null, p.last ?? null, p.nickname ?? null, p.sex, p.status, p.birth ?? null, p.death ?? null],
    );
    ids[p.key] = row?.id ?? '';
  }
  const parents = [['ando', 'richard'], ['medy', 'richard'], ['richard', 'peter'], ['ana', 'peter'], ['richard', 'mia'], ['ana', 'mia']];
  for (const [parent, child] of parents) {
    await query('insert into parent_link (parent_id, child_id, kind) values ($1, $2, $3)', [ids[parent], ids[child], 'biological']);
  }
  const [a, b] = [ids.ana, ids.duplicate].sort();
  await query("insert into spouse_link (person_a_id, person_b_id, status) values ($1, $2, 'former')", [a, b]);
  for (const [key, email] of [['peter', PETER_EMAIL], ['grace', GRACE_EMAIL], ['mia', MIA_EMAIL]]) {
    await query('insert into relative (person_id, email) values ($1, $2)', [ids[key], email]);
  }

  adminContext = await browser.newContext(contextOptions);
  admin = await adminContext.newPage();
  await signIn(admin, ADMIN_EMAIL);
  await query('update app_admin set person_id = $1', [ids.marie]);
  ({ context: peterContext, page: peter } = await newPhone(browser, contextOptions));
  await signIn(peter, PETER_EMAIL);
  await expect(peter).toHaveURL(new RegExp(`/people/${ids.peter}$`));
  ({ context: peterTabletContext, page: peterTablet } = await newPhone(browser, contextOptions));
  await signIn(peterTablet, PETER_EMAIL);
});

test.afterAll(async () => {
  await adminContext.close();
  await peterContext.close();
  await peterTabletContext.close();
});

async function newPhone(browser: Browser, options: object): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext(options);
  return { context, page: await context.newPage() };
}

async function search(page: Page, name: string): Promise<void> {
  await page.getByRole('searchbox', { name: 'Search people by name' }).fill(name);
}

function row(page: Page, name: string | RegExp) {
  return page.getByRole('list', { name: 'Matching people' }).getByRole('link', { name });
}

async function familyCardNames(page: Page): Promise<string> {
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Family', exact: true }) });
  return (await card.textContent()) ?? '';
}

test('Search entry points: the Search tab and the top-bar icon both open Search', async () => {
  await peter.goto(`/people/${ids.peter}`);
  const tab = peter.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Search' });
  await expect(tab).toBeEnabled();
  await tab.click();
  await expect(peter).toHaveURL(/\/search$/);
  await expect(peter.getByRole('searchbox', { name: 'Search people by name' })).toBeVisible();

  await peter.goto(`/people/${ids.peter}`);
  await peter.getByRole('banner').getByRole('link', { name: 'Search' }).click();
  await expect(peter).toHaveURL(/\/search$/);
  await expect(peter.getByRole('searchbox', { name: 'Search people by name' })).toBeVisible();
});

test('E01-REQ-40, E01-REQ-41: Peter searches "Lola", reads the row and opens Lola Medy', async () => {
  await peter.goto('/search');
  await search(peter, 'Lola');
  const lola = row(peter, /Remedios Cruz Reyes/);
  await expect(lola).toContainText('Remedios Cruz Reyes · Lola Medy');
  await expect(lola).toContainText('Born 1941');
  await lola.click();
  await expect(peter).toHaveURL(new RegExp(`/people/${ids.medy}$`));
  await expect(peter.getByRole('heading', { level: 1 })).toHaveText('Remedios Cruz Reyes');
});

test('Accents ignored and E01-REQ-42: "Pena" finds Tita Luz Peña; "Lolo Pepe" finds nobody', async () => {
  await peter.goto('/search');
  await search(peter, 'Pena');
  await expect(row(peter, /Luz Peña/)).toBeVisible();
  await search(peter, 'Lolo Pepe');
  await expect(peter.getByRole('heading', { name: 'Nobody matches “Lolo Pepe”' })).toBeVisible();
  await expect(peter.getByText('Try a first name, last name or nickname.')).toBeVisible();
});

test('Confirm before hiding, Undo, Undo restores: Tita Marie hides the duplicate Richard from search, goes back with an Undo note and undoes it', async () => {
  await admin.goto('/search');
  await search(admin, 'Richard');
  await expect(row(admin, /Richard Reyes/)).toHaveCount(2);
  // The name stays out of the address, so it never reaches a request log.
  await expect(admin).toHaveURL(/\/search$/);
  await admin.locator(`a[href="/people/${ids.duplicate}"]`).click();
  await expect(admin).toHaveURL(new RegExp(`/people/${ids.duplicate}$`));

  await admin.getByRole('button', { name: 'Hide Richard from the family record' }).click();
  const sheet = admin.getByRole('alertdialog', { name: 'Hide Richard Reyes from the family record?' });
  await expect(sheet).toContainText('He and his family links disappear for everyone. You can restore him from Hidden people.');
  await sheet.getByRole('button', { name: 'Hide' }).click();

  // Back to the same search, read again.
  await expect(admin).toHaveURL(/\/search$/);
  await expect(admin.getByRole('searchbox', { name: 'Search people by name' })).toHaveValue('Richard');
  await expect(admin.getByRole('status').filter({ hasText: 'is hidden' })).toHaveText('Richard Reyes is hidden.Undo');
  await expect(row(admin, /Richard Reyes/)).toHaveCount(1);
  await expect(admin.locator(`a[href="/people/${ids.duplicate}"]`)).toHaveCount(0);

  // Undo, inside the note's 8 seconds.
  await admin.getByRole('button', { name: 'Undo' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'is hidden' })).toHaveCount(0);
  await expect(row(admin, /Richard Reyes/)).toHaveCount(2);
  await admin.goto(`/people/${ids.ana}`);
  await expect(admin.locator(`a[href="/people/${ids.duplicate}"]`)).toBeVisible();
});

test('E01-REQ-22, Hidden page: hidden, the duplicate is gone from Ana\'s card and his page is not available, for both', async () => {
  await admin.goto(`/people/${ids.duplicate}`);
  await admin.getByRole('button', { name: 'Hide Richard from the family record' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Hide' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'is hidden' })).toBeVisible();
  // While the Undo note is up, the Menu sheet covers it, not the other way round.
  await admin.getByRole('button', { name: 'Menu' }).click();
  await expect(admin.getByRole('link', { name: 'Hidden people' })).toBeVisible();
  await admin.getByRole('link', { name: 'Hidden people' }).click({ trial: true, timeout: 2000 });
  await admin.keyboard.press('Escape');

  for (const page of [admin, peter]) {
    await page.goto(`/people/${ids.ana}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ana');
    await expect(page.locator(`a[href="/people/${ids.duplicate}"]`)).toHaveCount(0);
    expect(await familyCardNames(page)).not.toContain('Former husband');
    await page.goto(`/people/${ids.duplicate}`);
    await expect(page.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
    await page.goto('/search');
    await search(page, 'Richard');
    await expect(row(page, /Richard Reyes/)).toHaveCount(1);
  }
});

test('E01-REQ-24, Hidden people page: Tita Marie restores the duplicate from Menu › Hidden people', async () => {
  await admin.goto(`/people/${ids.marie}`);
  await admin.getByRole('button', { name: 'Menu' }).click();
  await admin.getByRole('link', { name: 'Hidden people' }).click();
  await expect(admin).toHaveURL(/\/hidden$/);
  const hidden = admin.getByRole('list', { name: 'Hidden people' }).getByRole('listitem');
  await expect(hidden).toHaveCount(1);
  await expect(hidden).toContainText('Richard Reyes');
  await expect(hidden).toContainText('Born 1969');
  await hidden.getByRole('button', { name: 'Restore' }).click();
  await expect(admin.getByRole('heading', { name: 'Nobody is hidden' })).toBeVisible();

  await admin.goto(`/people/${ids.ana}`);
  await expect(admin.locator(`a[href="/people/${ids.duplicate}"]`)).toContainText('Former husband');
});

test('Confirm before removing, Removed access card, E01-REQ-08: Tita Marie removes Peter; his next tap is not available and signs him out', async () => {
  // Peter has Search open on his second phone while his access is removed.
  await peterTablet.goto('/search');
  await expect(peterTablet.getByRole('searchbox', { name: 'Search people by name' })).toBeVisible();
  await admin.goto(`/people/${ids.peter}/invite`);
  await expect(admin.getByText('Peter has signed in and can open MyGeneology.')).toBeVisible();
  await admin.getByRole('button', { name: 'Remove access' }).click();
  const sheet = admin.getByRole('alertdialog', { name: "Remove Peter's access?" });
  await expect(sheet).toContainText("He won't be able to open MyGeneology. His profile stays.");
  await sheet.getByRole('button', { name: 'Remove' }).click();
  await expect(admin.getByText("Peter can't sign in. Invite again to give access.")).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Remove access' })).toHaveCount(0);

  // Signed out everywhere: his Supabase sessions are gone.
  const sessions = await query<{ n: string }>(
    'select count(*) as n from auth.sessions s join relative r on r.auth_user_id = s.user_id where r.person_id = $1',
    [ids.peter],
  );
  expect(Number(sessions[0]?.n)).toBe(0);

  await peter.goto(`/people/${ids.medy}`);
  await expect(peter.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
  await expect
    .poll(async () => (await peterContext.cookies()).filter((c) => /^sb-.*-auth-token/.test(c.name)).length, { timeout: 10_000 })
    .toBe(0);
  await peter.goto(`/people/${ids.medy}`);
  await expect(peter).toHaveURL(/\/sign-in$/);

  // Typing on the Search page he already had open refuses him and signs him out too.
  await search(peterTablet, 'Lola');
  await expect(peterTablet.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
  await expect(peterTablet.getByRole('searchbox')).toHaveCount(0);
  await expect
    .poll(async () => (await peterTabletContext.cookies()).filter((c) => /^sb-.*-auth-token/.test(c.name)).length, { timeout: 10_000 })
    .toBe(0);
});

test('Pronouns by sex: Grace\'s sheet reads "she"', async () => {
  await admin.goto(`/people/${ids.grace}/invite`);
  await admin.getByRole('button', { name: 'Remove access' }).click();
  await expect(admin.getByRole('alertdialog', { name: "Remove Grace's access?" })).toContainText("She won't be able to open MyGeneology. Her profile stays.");
  await admin.getByRole('button', { name: 'Cancel' }).click();
  await expect(admin.getByRole('alertdialog')).toHaveCount(0);
});

test('E01-REQ-25, Restored relative\'s reply: Mia hidden and restored gets the same reply and no email; her card reads removed', async ({ browser, contextOptions }) => {
  await admin.goto(`/people/${ids.mia}`);
  await admin.getByRole('button', { name: 'Hide Mia from the family record' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Hide' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Mia Reyes is hidden' })).toBeVisible();
  await admin.getByRole('button', { name: 'Undo' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'is hidden' })).toHaveCount(0);

  await admin.goto(`/people/${ids.mia}/invite`);
  await expect(admin.getByText("Mia can't sign in. Invite again to give access.")).toBeVisible();

  // Peter's address is removed too, so Grace, still invited, is the control.
  const phone = await newPhone(browser, contextOptions);
  await expectNoEmailWhileOneArrives(phone.page, MIA_EMAIL, GRACE_EMAIL);
  await expectNoEmailWhileOneArrives(phone.page, PETER_EMAIL, GRACE_EMAIL);
  await phone.context.close();
});

test('Invite again, Fresh sign-in after re-invite: Peter invited again signs in with a new link and lands on his profile', async ({ browser, contextOptions }) => {
  await admin.goto(`/people/${ids.peter}/invite`);
  await admin.getByLabel("Peter's email").fill(PETER_EMAIL);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Invitation sent' })).toBeVisible();
  await expect(admin.getByText("Peter is invited and hasn't signed in yet.")).toBeVisible();

  const phone = await newPhone(browser, contextOptions);
  await signIn(phone.page, PETER_EMAIL);
  await expect(phone.page).toHaveURL(new RegExp(`/people/${ids.peter}$`));
  await expect(phone.page.getByText('This is you')).toBeVisible();
  await phone.context.close();
});

test('The admin may hide herself: hiding her own record takes her to Welcome, which sends her to Hidden people to restore it', async () => {
  await admin.goto(`/people/${ids.marie}`);
  await admin.getByRole('button', { name: 'Hide Marie from the family record' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Hide' }).click();
  await expect(admin.getByRole('status').filter({ hasText: 'Marie Reyes is hidden' })).toBeVisible();
  await admin.goto('/');
  await expect(admin).toHaveURL(/\/welcome$/);
  // She restores herself rather than adding a second record of herself.
  await expect(admin.getByRole('heading', { name: 'Your own record is hidden.' })).toBeVisible();
  await expect(admin.getByRole('link', { name: /Add yourself/ })).toHaveCount(0);
  await admin.getByRole('link', { name: 'Hidden people' }).click();
  await expect(admin).toHaveURL(/\/hidden$/);
  await admin.getByRole('list', { name: 'Hidden people' }).getByRole('button', { name: 'Restore' }).click();
  await expect(admin.getByRole('heading', { name: 'Nobody is hidden' })).toBeVisible();
  await admin.goto('/');
  await expect(admin).toHaveURL(new RegExp(`/people/${ids.marie}$`));
});
