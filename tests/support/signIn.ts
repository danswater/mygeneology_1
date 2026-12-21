import { expect, type Page } from '@playwright/test';
import { messagesTo, newSignInLink } from './mailpit';

/**
 * Signs in through the real flow: request a link, open it from Mailpit, tap
 * "Sign in". Asks again, as a person would, if no email comes: Supabase Auth
 * drops a request that follows the last one too closely.
 */
export async function signIn(page: Page, email: string): Promise<void> {
  const known = new Set((await messagesTo(email)).map((m) => m.ID));
  let link: string | undefined;
  for (let attempt = 0; attempt < 3 && !link; attempt += 1) {
    await page.goto('/sign-in');
    await page.getByLabel('Your email').fill(email);
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    link = await newSignInLink(email, known, 6000);
  }
  if (!link) {
    throw new Error('No sign-in email arrived');
  }
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth/confirm'));
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/sign-in');
}
