import { defineConfig, devices } from '@playwright/test';

/** Captures the README screenshots from a seeded demo account. Run `npm run db:seed` first. */
export default defineConfig({
  testDir: './screenshots',
  workers: 1,
  timeout: 120_000,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
});
