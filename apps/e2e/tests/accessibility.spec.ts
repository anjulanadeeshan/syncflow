import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createProjectThroughUi, registerThroughUi, uniqueEmail } from './helpers';

/** Fails on serious or critical WCAG 2 A/AA violations and prints what to fix. */
async function expectNoSeriousViolations(page: Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
  const summary = serious.flatMap((violation) =>
    violation.nodes.slice(0, 3).map((node) => {
      const data = node.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number } | undefined;
      const colours = data?.contrastRatio ? ` [${data.fgColor} on ${data.bgColor}, ${data.contrastRatio}:1]` : '';
      return `${violation.id}${colours} ${node.html.slice(0, 110)}`;
    }),
  );
  expect(summary, `Accessibility problems on ${name}`).toEqual([]);
}

test.describe('Accessibility (axe, WCAG 2.1 A/AA)', () => {
  test('public pages', async ({ page }) => {
    for (const path of ['/login', '/register', '/forgot-password']) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expectNoSeriousViolations(page, path);
    }
  });

  test('signed-in pages', async ({ page }) => {
    await registerThroughUi(page, uniqueEmail('a11y'));
    for (const path of ['/dashboard', '/my-tasks', '/learning', '/skills', '/certificates', '/account']) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSeriousViolations(page, path);
    }
  });

  test('project pages', async ({ page }) => {
    await registerThroughUi(page, uniqueEmail('a11y-project'));
    await createProjectThroughUi(page, 'Access Thesis', 'ACC');
    const board = page.url();
    for (const section of ['', '/milestones', '/time', '/logbook', '/notes', '/share']) {
      await page.goto(`${board}${section}`);
      await expect(page.getByRole('heading', { name: /Access Thesis/ }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSeriousViolations(page, `project${section || ' board'}`);
    }
  });
});
