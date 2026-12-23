import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN_EMAIL, API_PORT, API_URL, REPO_ROOT, stack, WEB_URL } from './support/stack';

// End-to-end journeys against the local Supabase stack (`supabase start`),
// the Go API and a production build of the web service.
const s = stack();

export default defineConfig({
  testDir: './e2e',
  globalSetup: './support/globalSetup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    ...devices['Pixel 7'],
  },
  webServer: [
    {
      // Build, then exec, so stopping the server stops the API itself.
      command: 'go build -o ../tests/.bin/api ./cmd/api && exec ../tests/.bin/api',
      cwd: path.join(REPO_ROOT, 'api'),
      name: 'api',
      port: API_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: s.DB_URL,
        SUPABASE_URL: s.API_URL,
        SUPABASE_SECRET_KEY: s.SECRET_KEY,
        ADMIN_EMAIL,
        // The tests sign in many times a minute; production keeps the limits.
        SIGN_IN_THROTTLE: 'off',
        PKG_CONFIG_PATH: process.env.PKG_CONFIG_PATH ?? '',
      },
    },
    {
      command: 'npm run build && npm run start',
      cwd: path.join(REPO_ROOT, 'web'),
      name: 'web',
      url: `${WEB_URL}/sign-in`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        API_URL,
        SUPABASE_URL: s.API_URL,
        SUPABASE_PUBLISHABLE_KEY: s.PUBLISHABLE_KEY,
        FAMILY_NAME: 'Reyes',
        ADMIN_NAME: 'Tita Marie',
        PORT: '3000',
      },
    },
  ],
});
