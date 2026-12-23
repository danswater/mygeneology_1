import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { query, resetStack } from '../support/reset';
import { signIn } from '../support/signIn';
import { ADMIN_EMAIL } from '../support/stack';

// Story S2: family links on the profile, with an invented family.
test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
const ids: Record<string, string> = {};

type Seed = { key: string; first: string; last?: string; nickname?: string; sex: 'male' | 'female' | 'unknown'; year?: number };

const PEOPLE: Seed[] = [
  { key: 'tomas', first: 'Tomas', last: 'Santos', sex: 'male', year: 1940 },
  { key: 'carmen', first: 'Carmen', last: 'Santos', sex: 'female', year: 1945 },
  { key: 'richard', first: 'Richard', last: 'Santos', sex: 'male', year: 1969 },
  { key: 'ana', first: 'Ana', last: 'Villa', sex: 'female', year: 1970 },
  { key: 'grace', first: 'Grace', last: 'Lim', sex: 'female', year: 1975 },
  { key: 'zoe', first: 'Zoe', last: 'Lim', sex: 'female', year: 1996 },
  { key: 'peter', first: 'Peter', last: 'Santos', sex: 'male', year: 1998 },
  { key: 'leo', first: 'Leo', last: 'Villa', sex: 'unknown', year: 2001 },
  { key: 'mia', first: 'Mia', last: 'Santos', sex: 'female', year: 2003 },
  { key: 'ramon', first: 'Ramon', last: 'Cruz', sex: 'male', year: 1950 },
  { key: 'liza', first: 'Liza', last: 'Cruz', sex: 'female', year: 1980 },
  { key: 'ando', first: 'Fernando', last: 'Reyes', nickname: 'Lolo Ando', sex: 'male', year: 1915 },
  { key: 'pacing', first: 'Pacita', last: 'Reyes', nickname: 'Lola Pacing', sex: 'female', year: 1918 },
  { key: 'medy', first: 'Remedios', last: 'Reyes', nickname: 'Lola Medy', sex: 'female', year: 1941 },
  { key: 'ben', first: 'Benito', last: 'Reyes', nickname: 'Ben', sex: 'male', year: 1943 },
  { key: 'paolo', first: 'Paolo', last: 'Dizon', sex: 'male', year: 1990 },
  { key: 'pia', first: 'Pia', last: 'Dizon', sex: 'female', year: 2000 },
  { key: 'nina', first: 'Nina', last: 'Dizon', sex: 'female' },
];

test.beforeAll(async ({ browser, contextOptions }) => {
  await resetStack();
  for (const p of PEOPLE) {
    const [row] = await query<{ id: string }>(
      'insert into person (first_name, last_name, nickname, sex, birth_year) values ($1, $2, $3, $4, $5) returning id',
      [p.first, p.last ?? null, p.nickname ?? null, p.sex, p.year ?? null],
    );
    ids[p.key] = row?.id ?? '';
  }
  context = await browser.newContext(contextOptions);
  page = await context.newPage();
  await signIn(page, ADMIN_EMAIL);
});

test.afterAll(async () => {
  await context.close();
});

async function seedParent(parent: string, child: string, kind: string): Promise<void> {
  await query('insert into parent_link (parent_id, child_id, kind) values ($1, $2, $3)', [ids[parent], ids[child], kind]);
}

async function openLinkFamily(key: string): Promise<void> {
  await page.goto(`/people/${ids[key]}/family`);
  await expect(page.getByRole('heading', { name: 'Link family' })).toBeVisible();
}

/** Adds a parent, spouse or child on the open Link family screen and waits for the result. */
async function addFamily(relation: 'parent' | 'spouse' | 'child', search: string, name: RegExp, type: string): Promise<void> {
  await page.getByLabel('Relationship').selectOption(relation);
  await page.getByLabel('Person').fill(search);
  await page.getByRole('list', { name: 'Matching people' }).getByRole('button', { name }).click();
  await page.getByLabel('Type', { exact: true }).selectOption(type);
  await page.getByRole('button', { name: 'Link', exact: true }).click();
}

function tile(group: string, name: string): ReturnType<Page['getByRole']> {
  return page.getByRole('region', { name: group }).getByRole('link', { name });
}

test('Design: a person with no links shows "No family linked yet." and opens Link family', async () => {
  await page.goto(`/people/${ids.nina}`);
  await expect(page.getByText('No family linked yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Link family' }).click();
  await expect(page.getByRole('heading', { name: 'Link family' })).toBeVisible();
});

test('Design: the picker lists nobody for one letter and Grace for "Gr"', async () => {
  await openLinkFamily('richard');
  await page.getByLabel('Relationship').selectOption('spouse');
  await page.getByLabel('Person').fill('G');
  await page.waitForTimeout(500);
  await expect(page.getByRole('list', { name: 'Matching people' })).toHaveCount(0);
  await page.getByLabel('Person').fill('Gr');
  await expect(page.getByRole('list', { name: 'Matching people' }).getByRole('button', { name: /Grace Lim/ })).toBeVisible();
});

test('E01-REQ-16, E01-REQ-17: Edit › Family links Richard to his father, step-mother, former and current wife and two children', async () => {
  await page.goto(`/people/${ids.richard}`);
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('link', { name: 'Link family' }).click();
  await expect(page.getByRole('heading', { name: 'Link family' })).toBeVisible();

  const links = [
    ['parent', 'Tom', /Tomas Santos/, 'biological'],
    ['parent', 'Carm', /Carmen Santos/, 'step'],
    ['spouse', 'Ana', /Ana Villa/, 'former'],
    ['spouse', 'Grace', /Grace Lim/, 'current'],
    ['child', 'Peter', /Peter Santos/, 'biological'],
    ['child', 'Mia', /Mia Santos/, 'biological'],
  ] as const;
  for (const [relation, search, name, type] of links) {
    await addFamily(relation, search, name, type);
    await expect(page.getByRole('status').filter({ hasText: 'is linked.' })).toBeVisible();
  }
  await expect(page.getByRole('list', { name: 'Linked family' }).getByRole('listitem')).toHaveCount(6);

  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Richard Santos' })).toBeVisible();
  const family = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Family' }) });
  await expect(family.getByRole('heading', { level: 3 })).toHaveText(['Parents', 'Spouses', 'Children']);
  for (const [group, names] of [
    ['Parents', ['Tomas, Father', 'Carmen, Stepmother']],
    ['Spouses', ['Ana, Former wife', 'Grace, Wife']],
    ['Children', ['Peter, Son', 'Mia, Daughter']],
  ] as const) {
    const labels = await page.getByRole('region', { name: group }).getByRole('link').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    expect(labels).toEqual(names);
  }

  const rows = await query<{ n: number }>('select (select count(*) from parent_link)::int + (select count(*) from spouse_link)::int as n');
  expect(rows[0]?.n).toBe(6);
});

test('E01-REQ-16: Ramon linked as Liza\'s adoptive parent shows "Adoptive father"', async () => {
  await openLinkFamily('liza');
  await addFamily('parent', 'Ramon', /Ramon Cruz/, 'adoptive');
  await expect(page.getByRole('status').filter({ hasText: 'Ramon Cruz is linked.' })).toBeVisible();
  await page.goto(`/people/${ids.liza}`);
  await expect(tile('Parents', 'Ramon, Adoptive father')).toBeVisible();
});

test('E01-REQ-21, AD-4: tapping Mia opens her profile; Peter sees Mia, Leo and Zoe as half and step siblings', async () => {
  await seedParent('ana', 'peter', 'biological');
  await seedParent('grace', 'mia', 'biological');
  await seedParent('ana', 'leo', 'biological');
  await seedParent('grace', 'zoe', 'biological');
  await seedParent('richard', 'zoe', 'step');

  await page.goto(`/people/${ids.richard}`);
  await tile('Children', 'Mia, Daughter').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mia Santos' })).toBeVisible();

  await page.goto(`/people/${ids.peter}`);
  const siblings = await page.getByRole('region', { name: 'Siblings' }).getByRole('link').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  expect(siblings).toEqual(['Zoe, Stepsister', 'Leo, Half-sibling', 'Mia, Half-sister']);
  await expect(tile('Parents', 'Richard, Father')).toBeVisible();
  await expect(tile('Parents', 'Ana, Mother')).toBeVisible();

  const tables = await query<{ table_name: string }>("select table_name from information_schema.tables where table_schema = 'public' and table_name like '%link%' order by 1");
  expect(tables.map((t) => t.table_name)).toEqual(['parent_link', 'spouse_link']);
});

test('Sibling type, Kin tile: Ben is Lola Medy\'s brother; tiles show the nickname or first name', async () => {
  for (const child of ['medy', 'ben']) {
    await seedParent('ando', child, 'biological');
    await seedParent('pacing', child, 'biological');
  }
  await page.goto(`/people/${ids.medy}`);
  await expect(tile('Siblings', 'Ben, Brother')).toBeVisible();
  await expect(tile('Parents', 'Lolo Ando, Father')).toBeVisible();

  await page.goto(`/people/${ids.ando}`);
  const lola = tile('Children', 'Lola Medy, Daughter');
  await expect(lola).toContainText('Lola Medy');
  // Initials come from first and last name, as on her own profile: Remedios Reyes.
  await expect(lola.getByRole('img', { name: 'Lola Medy' })).toHaveText('RR');

  await page.goto(`/people/${ids.richard}`);
  await expect(tile('Parents', 'Tomas, Father')).toContainText('Tomas');
});

test('E01-REQ-18: linking Peter as Tomas\'s parent is refused with a banner and nothing saved', async () => {
  const before = await query('select id from parent_link');
  await openLinkFamily('tomas');
  await addFamily('parent', 'Peter', /Peter Santos/, 'biological');
  await expect(page.getByRole('alert').filter({ hasText: 'ancestor' })).toHaveText(
    'That link would make someone their own ancestor. Check who is the parent and who is the child.',
  );
  expect(await query('select id from parent_link')).toHaveLength(before.length);
});

test('E01-REQ-19, AD-17: a parent born 1990 for a child born 2000 warns, and keep the link saves it', async () => {
  await openLinkFamily('pia');
  await addFamily('parent', 'Paolo', /Paolo Dizon/, 'biological');
  const warning = page.getByRole('alert').filter({ hasText: 'birth' });
  await expect(warning).toContainText("Paolo Dizon would be 10 at Pia's birth.");
  expect(await query('select id from parent_link where child_id = $1', [ids.pia])).toHaveLength(0);
  await warning.getByRole('button', { name: 'Keep the link' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Paolo Dizon is linked.' })).toBeVisible();
  expect(await query('select id from parent_link where child_id = $1', [ids.pia])).toHaveLength(1);
});

test('Change and remove: Ana becomes "Wife" then leaves; Carmen becomes "Adoptive mother" then leaves', async () => {
  await openLinkFamily('richard');
  const row = (name: string) => page.getByRole('list', { name: 'Linked family' }).getByRole('listitem').filter({ hasText: name });

  await page.getByLabel('Type for Ana').selectOption('current');
  await expect(row('Ana').getByText('Wife', { exact: true })).toBeVisible();
  await page.getByLabel('Type for Carmen').selectOption('adoptive');
  await expect(row('Carmen').getByText('Adoptive mother', { exact: true })).toBeVisible();
  await page.goto(`/people/${ids.richard}`);
  await expect(tile('Spouses', 'Ana, Wife')).toBeVisible();
  await expect(tile('Parents', 'Carmen, Adoptive mother')).toBeVisible();

  await openLinkFamily('richard');
  await row('Ana').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ana is no longer linked.' })).toBeVisible();
  await row('Carmen').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Carmen is no longer linked.' })).toBeVisible();
  await page.goto(`/people/${ids.richard}`);
  await expect(page.getByRole('region', { name: 'Spouses' }).getByRole('link')).toHaveCount(1);
  await expect(tile('Spouses', 'Grace, Wife')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Parents' }).getByRole('link')).toHaveCount(1);
});
