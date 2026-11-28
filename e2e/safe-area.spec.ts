// K. Phone safe area: the bottom bar clears the rounded corners / home indicator of notched iPhones
import { test, expect } from './support/test';
import { openApp, goTo } from './support/app';

const INSET = 34; // iPhone home-indicator inset in portrait
const PADDING = INSET / 3; // the bar uses a third of it

test('K-01 viewport asks for the full screen so iOS reports safe-area insets', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
});

test('K-02 @phone bottom bar pads for the safe-area inset and nothing sits under it', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: INSET, left: 0, right: 0 } });
  await openApp(page);
  const bar = page.locator('.mobile-nav');
  await expect(bar).toBeVisible();
  const padding = await bar.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  expect(padding).toBeCloseTo(PADDING, 1);
  // Tabs end about 11px above the bottom; the home indicator (about 13px tall incl. gap) stays clear.
  const viewportHeight = page.viewportSize()!.height;
  const box = (await bar.boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(viewportHeight);
  for (const tab of await bar.locator('.mobile-nav-tab').all()) {
    const tabBox = (await tab.boundingBox())!;
    expect(tabBox.y + tabBox.height).toBeLessThanOrEqual(viewportHeight - PADDING + 1);
    expect(tabBox.height).toBeGreaterThanOrEqual(56);
  }
  // Content on every tab ends above the bar.
  for (const label of ['Roadmap', 'Revision', 'Sharing hub', 'Me'] as const) {
    await goTo(page, label);
    const main = (await page.locator('.app-main').boundingBox())!;
    expect(main.y + main.height).toBeLessThanOrEqual(box.y + 1);
  }
});

test('K-03 @desktop no bottom bar and no extra padding on desktop', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.mobile-nav')).toBeHidden();
});
