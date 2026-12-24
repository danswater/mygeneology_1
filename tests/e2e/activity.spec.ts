import { type Browser, type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import { query, resetStack } from '../support/reset';
import { signIn } from '../support/signIn';
import { ADMIN_EMAIL } from '../support/stack';

// Story S5: is the family using it?, with an invented family (story 1.5, Verification).
test.describe.configure({ mode: 'serial' });

const PETER_EMAIL = 'peter@example.com';
const GRACE_EMAIL = 'grace@example.com';

let admin: Page;
let adminContext: BrowserContext;
let peter: Page;
let peterContext: BrowserContext;
const ids: Record<string, string> = {};
let peterRelativeId = '';

type Seed = { key: string; first: string; last?: string; nickname?: string; sex: 'male' | 'female'; birth: number };

const PEOPLE: Seed[] = [
  { key: 'marie', first: 'Marie', last: 'Reyes', nickname: 'Tita Marie', sex: 'female', birth: 1958 },
  { key: 'lola', first: 'Remedios', last: 'Reyes', nickname: 'Lola Medy', sex: 'female', birth: 1941 },
  { key: 'peter', first: 'Peter', last: 'Reyes', sex: 'male', birth: 1998 },
  { key: 'grace', first: 'Grace', last: 'Reyes', sex: 'female', birth: 2000 },
];

type AppearedRow = { person_id: string; duration_ms: number; device: string };

test.beforeAll(async ({ browser, contextOptions }) => {
  await resetStack();
  for (const p of PEOPLE) {
    const [row] = await query<{ id: string }>(
      `insert into person (first_name, last_name, nickname, sex, living_status, birth_year)
       values ($1, $2, $3, $4, 'living', $5) returning id`,
      [p.first, p.last ?? null, p.nickname ?? null, p.sex, p.birth],
    );
    ids[p.key] = row?.id ?? '';
  }
  await query("insert into parent_link (parent_id, child_id, kind) values ($1, $2, 'biological')", [ids.lola, ids.peter]);
  for (const [key, email] of [['peter', PETER_EMAIL], ['grace', GRACE_EMAIL]]) {
    await query('insert into relative (person_id, email) values ($1, $2)', [ids[key], email]);
  }
  const [relative] = await query<{ id: string }>('select id from relative where person_id = $1', [ids.peter]);
  peterRelativeId = relative?.id ?? '';

  ({ context: adminContext, page: admin } = await newContext(browser, contextOptions));
  await signIn(admin, ADMIN_EMAIL);
  await query('update app_admin set person_id = $1', [ids.marie]);
  ({ context: peterContext, page: peter } = await newContext(browser, contextOptions));
  await signIn(peter, PETER_EMAIL);
  await expect(peter).toHaveURL(new RegExp(`/people/${ids.peter}$`));
});

test.afterAll(async () => {
  await adminContext.close();
  await peterContext.close();
});

async function newContext(browser: Browser, options: object): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext(options);
  return { context, page: await context.newPage() };
}

/** Peter's load-time events, oldest first. */
async function peterAppeared(): Promise<AppearedRow[]> {
  return query<AppearedRow>(
    `select person_id::text, duration_ms, device from activity_event
     where name = 'profile_appeared' and actor_id = $1 order by occurred_at`,
    [peterRelativeId],
  );
}

/** Forgets Peter's load-time events, so a step reads only its own. */
async function forgetPeterAppeared(): Promise<void> {
  await query("delete from activity_event where name = 'profile_appeared' and actor_id = $1", [peterRelativeId]);
}

test('E01-REQ-37, AD-20, Appeared event: Peter opens Lola on a phone', async () => {
  await forgetPeterAppeared();
  await peter.goto(`/people/${ids.lola}`);
  await expect(peter.getByRole('heading', { name: 'Remedios Reyes' })).toBeVisible();
  await expect.poll(() => peterAppeared()).toHaveLength(1);
  const [event] = await peterAppeared();
  expect(event?.person_id).toBe(ids.lola);
  expect(event?.device).toBe('phone');
  expect(event?.duration_ms).toBeGreaterThan(0);
  const opened = await query('select 1 from activity_event where name = $1 and actor_id = $2 and person_id = $3', ['profile_opened', peterRelativeId, ids.lola]);
  expect(opened.length).toBeGreaterThan(0);
});

test('AD-20: a move inside the app is timed from the tap', async () => {
  await forgetPeterAppeared();
  await peter.goto(`/people/${ids.peter}`);
  await expect(peter.getByRole('heading', { name: 'Peter Reyes' })).toBeVisible();
  // The page load's own report comes first; then only the tap's is left to come.
  await expect.poll(async () => (await peterAppeared()).map((e) => e.person_id)).toEqual([ids.peter]);
  await forgetPeterAppeared();
  await peter.getByRole('link', { name: /Lola Medy/ }).click();
  await expect(peter.getByRole('heading', { name: 'Remedios Reyes' })).toBeVisible();
  await expect.poll(() => peterAppeared()).toHaveLength(1);
  const [event] = await peterAppeared();
  expect(event).toMatchObject({ person_id: ids.lola, device: 'phone' });
  expect(event?.duration_ms).toBeGreaterThan(0);
  expect(event?.duration_ms).toBeLessThan(30_000);
});

test('Phone or other: Peter opens Lola on a desktop browser', async ({ browser }) => {
  const desktop = await browser.newContext({ ...devices['Desktop Chrome'] });
  try {
    const page = await desktop.newPage();
    await signIn(page, PETER_EMAIL);
    // Peter's phone loads stay for the Activity page; this step reads the desktop's alone.
    const fromDesktop = async () => (await peterAppeared()).filter((e) => e.device === 'other');
    const before = (await fromDesktop()).length;
    await page.goto(`/people/${ids.lola}`);
    await expect(page.getByRole('heading', { name: 'Remedios Reyes' })).toBeVisible();
    await expect.poll(async () => (await fromDesktop()).length).toBe(before + 1);
    expect((await fromDesktop()).at(-1)).toMatchObject({ person_id: ids.lola, device: 'other' });
  } finally {
    await desktop.close();
  }
});

test('Verify: the admin reads Menu › Activity', async () => {
  await admin.goto(`/people/${ids.marie}`);
  await admin.getByRole('button', { name: 'Menu' }).click();
  await admin.getByRole('link', { name: 'Activity' }).click();
  const month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Manila' });
  await expect(admin.getByRole('heading', { name: `Activity · ${month}` })).toBeVisible();
  await expect(admin.getByText('People in the family record')).toBeVisible();
  await expect(admin.getByText('Goal: 40 · good: 80')).toBeVisible();
  await expect(admin.getByText('1 of 2 relatives with access · goal 20%')).toBeVisible();
  await expect(admin.getByText('50%')).toBeVisible();
  await expect(admin.getByText('Must stay under 4 s · good: 2.5 s')).toBeVisible();
  await expect(admin.getByText(/^\d+\.\d s$/)).toBeVisible();
  await expect(admin.getByRole('progressbar')).toHaveCount(3);
  await expect(admin.getByText('Only you see this page. Counts leave out you and hidden people.')).toBeVisible();
});

test("Last opened: Peter's access card says he opened MyGeneology today", async () => {
  await admin.goto(`/people/${ids.peter}/invite`);
  await expect(admin.getByText(/Last opened MyGeneology today\./)).toBeVisible();
  await admin.goto(`/people/${ids.grace}/invite`);
  await expect(admin.getByText("Grace is invited and hasn't signed in yet.")).toBeVisible();
  await expect(admin.getByText(/Last opened/)).toHaveCount(0);
});

test('E01-REQ-33, Not available: Peter gets no Activity', async () => {
  await peter.goto('/activity');
  await expect(peter.getByRole('heading', { name: "This page isn't available" })).toBeVisible();
  await expect(peter.getByText('People in the family record')).toHaveCount(0);
  await peter.goto(`/people/${ids.peter}`);
  await peter.getByRole('button', { name: 'Menu' }).click();
  await expect(peter.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await expect(peter.getByRole('link', { name: 'Activity' })).toHaveCount(0);
});
