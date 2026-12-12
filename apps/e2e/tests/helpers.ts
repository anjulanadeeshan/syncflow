import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'E2e-Password-2026!';

/** A unique, throwaway account per test run so tests never collide or need cleanup. */
export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

export async function registerThroughUi(page: Page, email: string, name = 'E2E Student') {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

/** Creates a project from a template through the dialog and waits for its board to open. */
export async function createProjectThroughUi(page: Page, name: string, key: string, template = 'Final year project') {
  await page.getByRole('link', { name: 'Projects' }).first().click();
  await page.getByRole('button', { name: 'Create project' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Start from').selectOption({ label: template });
  await dialog.getByLabel(/^Project name/).fill(name);
  await dialog.getByLabel(/^Project key/).fill(key);
  await dialog.getByRole('button', { name: 'Create project', exact: true }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}
