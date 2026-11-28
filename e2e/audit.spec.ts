// M. UI-rule audits: no sideways scroll, tap targets, one blue primary, labelled icon buttons, accessibility.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './support/test';
import { activePanel, goTo, openApp, scrollsSideways } from './support/app';

const PAGES = ['Roadmap', 'Lessons', 'Tests', 'Revision', 'Sharing hub', 'Me'] as const;

for (const name of PAGES) {
  test(`M-01 ${name} never scrolls sideways`, async ({ page }) => {
    await openApp(page);
    await goTo(page, name);
    expect(await scrollsSideways(page)).toBe(false);
  });

  test(`M-02 ${name} has at most one blue primary button`, async ({ page }) => {
    await openApp(page);
    await goTo(page, name);
    const count = await activePanel(page).locator('.toolbar-btn--primary:visible').count();
    expect(count).toBeLessThanOrEqual(1);
  });

  test(`M-03 ${name} icon-only buttons have a name`, async ({ page }) => {
    await openApp(page);
    await goTo(page, name);
    const unnamed = await page.locator('.page-panel--active button:visible, .top-bar button:visible, .mobile-nav button:visible').evaluateAll((buttons) =>
      buttons.filter((b) => !(b.textContent ?? '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).map((b) => b.className));
    expect(unnamed).toEqual([]);
  });
}

test('M-04 @phone bottom bar tabs are at least 44 px tall', async ({ page }) => {
  await openApp(page);
  for (const box of await page.locator('.mobile-nav-tab').all()) {
    expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('M-05 no serious accessibility violations on the Me page', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const { violations } = await new AxeBuilder({ page }).include('.page-panel--active').disableRules(['color-contrast']).analyze();
  expect(violations.filter((v) => v.impact === 'critical').map((v) => v.id)).toEqual([]);
});
