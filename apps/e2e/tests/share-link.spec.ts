import { expect, test } from '@playwright/test';
import { registerThroughUi, uniqueEmail } from './helpers';

test('a supervisor link works without an account and stops working when revoked', async ({ page, browser }) => {
  await registerThroughUi(page, uniqueEmail('share'));
  await page.getByRole('link', { name: 'Projects' }).first().click();
  await page.getByRole('button', { name: 'Create project' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Start from').selectOption({ label: 'Final year project' });
  await dialog.getByLabel(/^Project name/).fill('Shared Thesis');
  await dialog.getByLabel(/^Project key/).fill('SHT');
  await dialog.getByRole('button', { name: 'Create project', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Shared Thesis' })).toBeVisible();

  await page.getByRole('link', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'New link' }).click();
  await page.getByRole('dialog').getByLabel('Who is it for?').fill('Dr Silva');
  await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click();
  const url = await page.getByLabel('Share link').inputValue();
  expect(url).toMatch(/\/share\/[A-Za-z0-9_-]{43}$/);
  await page.getByRole('button', { name: 'Done' }).click();

  // A fresh browser context has no cookies: this is exactly what a supervisor sees.
  const anonymous = await browser.newContext();
  const visitor = await anonymous.newPage();
  await visitor.goto(url);
  await expect(visitor.getByRole('heading', { name: 'Shared Thesis' })).toBeVisible();
  await expect(visitor.getByText('Milestones', { exact: true })).toBeVisible();
  await expect(visitor.getByText(/read-only/i)).toBeVisible();

  page.once('dialog', (confirm) => void confirm.accept());
  await page.getByRole('button', { name: 'Revoke' }).click();
  await expect(page.getByText('Revoked')).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText('This link is not available')).toBeVisible();
  await anonymous.close();
});
