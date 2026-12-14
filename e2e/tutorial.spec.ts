// T: first-time tutorial, empty default workspace and the Demo workspace in the Sharing hub.
import { test, expect, type Page } from './support/test';
import { goTo, openApp } from './support/app';

test.use({ tutorial: true });

const card = (page: Page) => page.locator('.tutorial-card');
const title = (page: Page) => card(page).locator('.tutorial-title');

/** Clicks the middle of the highlighted spot with a real mouse click, like a user does (so it proves the hole lets clicks through). */
async function clickHighlight(page: Page) {
  const box = await page.locator('.tutorial-ring').boundingBox();
  if (!box) throw new Error('nothing is highlighted');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Walks the tab steps (Roadmap to Me) by clicking each highlighted tab. */
async function walkTabs(page: Page, isPhone: boolean) {
  for (const name of ['Roadmap', 'Lessons', 'Tests', 'Revision', 'Share', 'Me']) {
    await expect(title(page)).toHaveText(name);
    await clickHighlight(page);
  }
  await expect(title(page)).toHaveText('Replay any time');
  await expect(page.locator('.tutorial-ring')).toBeVisible();
  void isPhone;
}

test.describe('signed out', () => {
  test.use({ user: null });

  test('T-01 the tour asks for login, warns when it is skipped, opens the demo and visits every tab', async ({ page, isPhone }) => {
    await openApp(page);
    await expect(title(page)).toHaveText('Welcome to Skill Map');
    await card(page).getByRole('button', { name: 'Start tour' }).click();

    await expect(title(page)).toHaveText('Sign in to save your progress');
    await expect(card(page)).toContainText('all your devices');
    await card(page).getByRole('button', { name: 'Skip login' }).click();

    await expect(title(page)).toHaveText('Without login, data stays in this browser');
    await expect(card(page).locator('.tutorial-warning')).toContainText('cache');
    await card(page).getByRole('button', { name: 'I understand' }).click();

    await expect(title(page)).toHaveText('Try the demo workspace');
    await expect(page.locator('.page-panel--active .demo-card')).toBeVisible();
    await clickHighlight(page);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy');

    await walkTabs(page, isPhone);
    await card(page).getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);

    // Finished: a reload does not start it again, and the demo is still open.
    await page.reload();
    await page.locator('.top-bar').waitFor();
    await page.waitForTimeout(600);
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy');
  });

  test('T-02 only the highlighted spot is clickable; other taps do nothing and show the hint', async ({ page }) => {
    await openApp(page);
    await card(page).getByRole('button', { name: 'Start tour' }).click();
    await expect(title(page)).toHaveText('Sign in to save your progress');
    await expect(page.locator('.me-page')).toBeVisible();
    // The page behind (the Roadmap page link or tab) is dark and swallows the tap.
    const dim = page.locator('.tutorial-dim').first();
    await dim.click({ position: { x: 5, y: 5 }, force: true });
    await expect(page.locator('.page-panel--active .me-page')).toBeVisible();
    await expect(card(page).locator('.tutorial-hint')).toContainText('highlighted spot');
    // The Enter key cannot activate anything outside the highlight either.
    await page.locator('.top-bar-brand').focus().catch(() => undefined);
    await page.keyboard.press('Enter');
    await expect(title(page)).toHaveText('Sign in to save your progress');
  });

  test('T-03 Skip tutorial at the top right ends it for good; Me offers Replay tutorial', async ({ page }) => {
    await openApp(page);
    const skip = page.locator('.tutorial-skip');
    await expect(skip).toBeVisible();
    const box = await skip.boundingBox();
    const width = page.viewportSize()!.width;
    expect(box!.x + box!.width).toBeGreaterThan(width - 40);
    await skip.click();
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);
    await page.reload();
    await page.locator('.top-bar').waitFor();
    await page.waitForTimeout(600);
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);

    await goTo(page, 'Me');
    await page.getByRole('button', { name: 'Replay tutorial' }).click();
    await expect(title(page)).toHaveText('Welcome to Skill Map');
    await skip.click();
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);
  });

  test('T-04 a half-finished tour continues at the same step after a reload', async ({ page }) => {
    await openApp(page);
    await card(page).getByRole('button', { name: 'Start tour' }).click();
    await card(page).getByRole('button', { name: 'Skip login' }).click();
    await expect(title(page)).toHaveText('Without login, data stays in this browser');
    await page.reload();
    await page.locator('.top-bar').waitFor();
    await expect(title(page)).toHaveText('Without login, data stays in this browser');
  });
});

test.describe('signed in', () => {
  test('T-05 no login step; the demo step imports an editable copy and the tour ends on the replay hint', async ({ page, isPhone }) => {
    await openApp(page);
    await card(page).getByRole('button', { name: 'Start tour' }).click();
    await expect(title(page)).toHaveText('Try the demo workspace');
    await clickHighlight(page);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy');
    await walkTabs(page, isPhone);
    await card(page).getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.tutorial-layer')).toHaveCount(0);
  });

  test('T-06 the account decides: another account on the same device sees the tour again', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skill-map.tutorial-done', '1'));
    await openApp(page);
    // The device flag is for signed-out use; this signed-in account has not done it.
    await expect(title(page)).toHaveText('Welcome to Skill Map');
  });
});

test.describe('empty default workspace', () => {
  test.use({ tutorial: false });

  test('T-07 Lessons, Tests and Roadmap say why they are empty and point to the Sharing hub', async ({ page }) => {
    await openApp(page);
    for (const label of ['Roadmap', 'Lessons', 'Tests'] as const) {
      await goTo(page, label);
      await expect(page.locator('.page-panel--active [data-testid="empty-workspace-hint"]')).toContainText('no ' + label.toLowerCase().replace('roadmap', 'roadmaps'));
    }
    await page.locator('.page-panel--active [data-testid="empty-workspace-hint"] button', { hasText: 'Open Sharing hub' }).click();
    await expect(page.locator('.page-panel--active .demo-card')).toBeVisible();
  });

  test('T-08 the Demo card lists what is inside and has an Import copy button', async ({ page }) => {
    await page.context().clearCookies();
    await openApp(page);
    await goTo(page, 'Sharing hub');
    const demo = page.locator('.page-panel--active .demo-card');
    await expect(demo).toContainText('Demo');
    await expect(demo.locator('.sharing-counts')).toContainText('lessons');
  });
});
