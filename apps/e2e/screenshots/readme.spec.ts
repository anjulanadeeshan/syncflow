import { expect, test } from '@playwright/test';
import path from 'node:path';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');
const email = process.env.SEED_DEMO_EMAIL ?? 'demo@syncflow.local';
const password = process.env.SEED_DEMO_PASSWORD;

test('capture README screenshots from the seeded demo account', async ({ page, browser }) => {
  test.skip(!password, 'Set SEED_DEMO_PASSWORD to the password used when running `npm run db:seed`.');

  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.locator('input[type=password]:visible').fill(password!);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const shot = async (name: string, ready: () => Promise<unknown>) => {
    await ready();
    await page.waitForLoadState('networkidle');
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }); // hide the dev-mode badge
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  };

  await shot('dashboard', () => expect(page.getByText('Active projects', { exact: true })).toBeVisible());
  await page.goto('/my-tasks');
  await shot('my-tasks', () => expect(page.getByRole('heading').first()).toBeVisible());
  await page.goto('/learning');
  await shot('learning', () => expect(page.getByText('Google Data Analytics').first()).toBeVisible());
  await page.goto('/skills');
  await shot('skills', () => expect(page.getByRole('heading').first()).toBeVisible());

  await page.getByRole('link', { name: 'Projects' }).first().click();
  await page.getByRole('link', { name: /Final Year Thesis/ }).first().click();
  await shot('project-board', () => expect(page.getByRole('heading', { name: 'Final Year Thesis' })).toBeVisible());
  const board = page.url();
  for (const [name, section] of [['milestones', '/milestones'], ['time', '/time'], ['logbook', '/logbook'], ['notes', '/notes']] as const) {
    await page.goto(`${board}${section}`);
    await shot(name, () => expect(page.getByRole('heading', { name: /Final Year Thesis/ }).first()).toBeVisible());
  }

  // The supervisor's anonymous view.
  await page.goto(`${board}/share`);
  await page.getByRole('button', { name: 'New link' }).click();
  await page.getByRole('dialog').getByLabel('Who is it for?').fill('Dr Silva');
  await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click();
  const url = await page.getByLabel('Share link').inputValue();
  const anonymous = await browser.newContext({ viewport: { width: 1000, height: 900 } });
  const visitor = await anonymous.newPage();
  await visitor.goto(url);
  await expect(visitor.getByText('Weekly logbook')).toBeVisible();
  await visitor.waitForLoadState('networkidle');
  await visitor.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await visitor.screenshot({ path: path.join(OUT, 'supervisor-view.png'), fullPage: true });
  await anonymous.close();
});
