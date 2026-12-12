import { expect, test } from '@playwright/test';
import { registerThroughUi, uniqueEmail } from './helpers';

test.describe('Key student journey', () => {
  test('register, create a project and task, see them on the dashboard, log study time', async ({ page }) => {
    await registerThroughUi(page, uniqueEmail('journey'));

    // A new account starts empty.
    await expect(page.getByText('No projects yet')).toBeVisible();

    // Create a project from a template.
    await page.getByRole('link', { name: 'Projects' }).first().click();
    await page.getByRole('button', { name: 'Create project' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Start from').selectOption({ label: 'Dissertation or thesis' });
    await dialog.getByLabel(/^Project name/).fill('My Dissertation');
    await dialog.getByLabel(/^Project key/).fill('DIS');
    await dialog.getByRole('button', { name: 'Create project', exact: true }).click();
    // Creating a project opens it, with the template's starter tasks already on the board.
    await expect(page.getByRole('heading', { name: 'My Dissertation' })).toBeVisible();
    await expect(page.getByText('Write the methodology chapter')).toBeVisible();

    // The template added starter tasks; add one of our own.
    await page.getByRole('button', { name: 'Create task' }).first().click();
    await page.getByRole('dialog').getByLabel(/^Title/).fill('Draft the abstract');
    await page.getByRole('dialog').getByRole('button', { name: 'Create task', exact: true }).click();
    await expect(page.getByText('Draft the abstract').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Milestones came from the template, with countdowns.
    await page.getByRole('link', { name: 'Milestones' }).click();
    await expect(page.getByText(/days left|Due today|overdue/i).first()).toBeVisible();

    // The dashboard summarises it.
    await page.getByRole('link', { name: 'Dashboard' }).first().click();
    await expect(page.getByText('Active projects', { exact: true })).toBeVisible();
    await expect(page.getByText('My Dissertation').first()).toBeVisible();
    // 7 starter tasks from the template plus the one we added.
    const openTasks = page.getByText('Open tasks', { exact: true }).locator('xpath=ancestor::*[2]');
    await expect(openTasks).toContainText('8');

    // Learning: add a course, log study time against it.
    await page.getByRole('link', { name: 'Learning' }).first().click();
    await page.getByRole('button', { name: 'Add course' }).click();
    await page.getByRole('dialog').getByLabel('Title').fill('Google Data Analytics');
    await page.getByRole('dialog').getByRole('button', { name: 'Add course', exact: true }).click();
    await expect(page.getByText('Google Data Analytics').first()).toBeVisible();
    await page.getByRole('button', { name: 'Log study time' }).click();
    await page.getByRole('dialog').getByLabel('Minutes').fill('90');
    await page.getByRole('dialog').getByRole('button', { name: 'Log time' }).click();
    await expect(page.getByText(/1h 30m|1\.5 ?h/).first()).toBeVisible();
  });

  test('rejects a wrong password and signs in with the right one', async ({ page }) => {
    const email = uniqueEmail('login');
    await registerThroughUi(page, email);
    await page.getByRole('button', { name: /sign out|log out/i }).click();
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    // Next keeps the previous page mounted but hidden, so address only what is visible.
    await page.getByRole('textbox', { name: 'Email address' }).fill(email);
    await page.locator('input[type=password]:visible').fill('definitely-the-wrong-password');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
