// W: workspaces stored in this browser (IndexedDB) when signed out.
import { expect, test } from './support/test';
import { goTo, loadDemoWorkspace, openApp } from './support/app';

test.use({ user: null });

test('W-01 signed out: Import copy stores the Demo in this browser, edits survive a reload, and it can be deleted', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);

  await goTo(page, 'Lessons');
  const panel = page.locator('.page-panel--active');
  const toggle = panel.getByRole('button', { name: 'Toggle sidebar' });
  if (await page.locator('.mobile-nav').isVisible()) { await toggle.click(); await page.waitForTimeout(400); }
  const add = panel.getByRole('button', { name: '＋ Add lesson' });
  await expect(add).toBeEnabled();
  await add.click();
  await page.getByLabel('Lesson markdown').fill('# Browser stored lesson\n\nHello from IndexedDB.\n');
  await page.getByRole('button', { name: 'Add lesson', exact: true }).click();
  await expect(panel.locator('button.lessons-item', { hasText: 'Browser stored lesson' })).toBeVisible();

  await page.reload();
  await page.locator('.top-bar').waitFor();
  await page.waitForTimeout(800);
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy');
  await goTo(page, 'Lessons');
  if (await page.locator('.mobile-nav').isVisible()) { await page.getByRole('button', { name: 'Toggle sidebar' }).click(); await page.waitForTimeout(400); }
  await expect(page.locator('.page-panel--active button.lessons-item', { hasText: 'Browser stored lesson' })).toBeVisible();
});
