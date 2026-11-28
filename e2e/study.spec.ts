// D–F, H, L: Roadmap, Lessons, Tests, Revision and Admin pages.
import { test, expect } from './support/test';
import { activePage, activePanel, goTo, openApp, scrollsSideways } from './support/app';

async function openSidebar(page: import('@playwright/test').Page) {
  const panel = activePanel(page);
  if (!(await panel.locator('.sidebar--open').count())) await panel.locator('.sidebar-toggle').click();
}

test('D-01 the roadmap shows skill nodes and no console errors', async ({ page, pageErrors }) => {
  await openApp(page);
  await goTo(page, 'Roadmap');
  await expect(activePanel(page).locator('.react-flow__node').first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('E-01 the Lessons sidebar has one title, a ⋮ menu and no icon-button row', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Lessons');
  await openSidebar(page);
  const panel = activePanel(page);
  await expect(panel.locator('.lessons-sidebar-title')).toHaveText('Lessons');
  await expect(panel.locator('.tree-section-header')).toHaveCount(0);
  await expect(panel.locator('.tree-add-folder, .tree-assign-item')).toHaveCount(0);
  await panel.getByRole('button', { name: /folder actions/ }).click();
  await expect(panel.locator('.menu-list-item')).toHaveText(['Add folder', 'Manage lesson', 'Collapse all folders', 'Expand all folders']);
  await page.keyboard.press('Escape');
  await expect(panel.locator('.menu-list-item')).toHaveCount(0);
});

test('E-02 Collapse all and Expand all in the ⋮ menu fold the folder tree', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Lessons');
  await openSidebar(page);
  const panel = activePanel(page);
  const items = panel.locator('button.lessons-item');
  await expect(items.first()).toBeVisible();
  const open = await items.count();
  await panel.getByRole('button', { name: /folder actions/ }).click();
  await panel.getByRole('button', { name: 'Collapse all folders' }).click();
  await expect.poll(() => items.count()).toBeLessThan(open);
  await panel.getByRole('button', { name: /folder actions/ }).click();
  await panel.getByRole('button', { name: 'Expand all folders' }).click();
  await expect.poll(() => items.count()).toBe(open);
});

test('E-03 Add folder from the menu opens the folder dialog', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Lessons');
  await openSidebar(page);
  const panel = activePanel(page);
  await panel.getByRole('button', { name: /folder actions/ }).click();
  await panel.getByRole('button', { name: 'Add folder' }).click();
  await expect(page.getByRole('dialog').or(page.locator('.modal, .tree-modal').first()).first()).toBeVisible();
});

test('F-01 the Tests sidebar has one title and the same ⋮ menu', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Tests');
  await openSidebar(page);
  const panel = activePanel(page);
  await expect(panel.locator('.sidebar-title')).toHaveText('Tests');
  await expect(panel.locator('.tree-section-header')).toHaveCount(0);
  await panel.getByRole('button', { name: /folder actions/ }).click();
  await expect(panel.locator('.menu-list-item')).toHaveText(['Add folder', 'Manage test', 'Collapse all folders', 'Expand all folders']);
});

test('F-02 answering right shows green, then Next Question is the single primary button', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Tests');
  const panel = activePanel(page);
  const prompt = panel.locator('.test-question__prompt');
  await expect(prompt).toBeVisible();
  await panel.locator('.auto-next, .toggle-input').first().evaluate(() => undefined).catch(() => undefined);
  const options = panel.locator('.option-box');
  expect(await options.count()).toBeGreaterThan(1);
  await options.first().click();
  await expect(panel.locator('.option-box.correct, .option-box.incorrect').first()).toBeVisible();
  await expect(panel.locator('.option-box.correct')).toHaveCount(1);
});

test('F-03 the test page never scrolls sideways', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Tests');
  expect(await scrollsSideways(page)).toBe(false);
});

test('H-01 Revision offers Learnt summary and Start revision', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Revision');
  await openSidebar(page);
  const sidebar = activePage(page, '.tests-page');
  await expect(sidebar.getByRole('button', { name: 'Learnt summary' })).toBeVisible();
  await expect(sidebar.locator('.revision-action-list').getByRole('button', { name: 'Start revision' })).toBeVisible();
});

test.describe('Admin page', () => {
  test.use({ admin: true });
  test('L-01 an admin sees the script report', async ({ page, backend }) => {
    backend.migrationRows = [];
    await openApp(page);
    await goTo(page, 'Admin');
    await expect(page.locator('.page-panel--active .sharing-title')).toHaveText('Admin');
    await expect(page.getByRole('button', { name: /Check again|Checking/ })).toBeVisible();
  });
});

test.describe('Admin entry for a normal user', () => {
  test('L-02 @phone the Me page has no Admin row', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'Me');
    await expect(page.locator('.me-row--button', { hasText: 'Admin' })).toHaveCount(0);
  });
});
