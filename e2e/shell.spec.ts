// A. App shell and navigation
import { ANN } from './support/fakeBackend';
import { test, expect } from './support/test';
import { activePage, activePanel, goTo, loadDemoWorkspace, openApp, scrollsSideways } from './support/app';

const PAGES = ['Roadmap', 'Lessons', 'Tests', 'Revision', 'Sharing hub', 'Me'] as const;

test('A-01 @desktop top bar shows brand, page links, workspace, Sync, Me and the dark toggle', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.top-bar-brand')).toHaveText('Skill Map');
  await expect(page.locator('button.top-bar-link')).toHaveText(['Roadmap', 'Lessons', 'Tests', 'Revision', 'Sharing hub']);
  await expect(page.locator('.top-bar-workspace-trigger')).toBeVisible();
  await expect(page.locator('.top-bar-sync')).toBeVisible();
  await expect(page.locator('.top-bar-me')).toBeVisible();
  await expect(page.locator('.top-bar-theme')).toBeVisible();
  await expect(page.locator('.mobile-nav')).toBeHidden();
  await expect(page.locator('.top-bar-hamburger')).toBeHidden();
});

test('A-02 @desktop every page link opens its page, highlights itself and keeps page state', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  for (const label of ['Roadmap', 'Lessons', 'Tests', 'Revision', 'Sharing hub'] as const) {
    await goTo(page, label);
    await expect(page.locator('button.top-bar-link--active')).toHaveText(label);
    await expect(page.locator('.page-panel--active')).toHaveCount(1);
  }
  // A lesson chosen on Lessons is still chosen after a round trip.
  await goTo(page, 'Lessons');
  await page.locator('button.lessons-item', { hasText: 'Spanish Greetings' }).click();
  await expect(activePanel(page).locator('.lessons-content')).toContainText('Greetings');
  await goTo(page, 'Tests');
  await goTo(page, 'Lessons');
  await expect(page.locator('button.lessons-item--selected, button.lessons-item.tree-item--selected, button.lessons-item[aria-current]').first()).toBeVisible();
  await expect(activePanel(page).locator('.lessons-content')).toContainText('Greetings');
});

test.describe('Admin link', () => {
  test('A-03a @desktop is hidden for a normal user', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('button.top-bar-link', { hasText: 'Admin' })).toHaveCount(0);
  });
  test.describe('admin user', () => {
    test.use({ admin: true });
    test('A-03b @desktop is shown for an admin', async ({ page }) => {
      await openApp(page);
      await expect(page.locator('button.top-bar-link', { hasText: 'Admin' })).toBeVisible();
    });
  });
  test.describe('signed out', () => {
    test.use({ user: null });
    test('A-03c @desktop is hidden when signed out', async ({ page }) => {
      await openApp(page);
      await expect(page.locator('button.top-bar-link', { hasText: 'Admin' })).toHaveCount(0);
    });
  });
});

test('A-04 @tablet at 820 px the page links fold into a menu; Sync and Me stay in the bar', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.top-bar-hamburger')).toBeVisible();
  await expect(page.locator('.mobile-nav')).toBeHidden();
  await expect(page.locator('button.top-bar-link').first()).toBeHidden();
  await expect(page.locator('.top-bar-sync')).toBeVisible();
  await expect(page.locator('.top-bar-me')).toBeVisible();
  await page.locator('.top-bar-hamburger').click();
  await expect(page.locator('.top-bar-menu--open button.top-bar-link')).toHaveCount(5);
  await expect(page.locator('.top-bar-menu--open .top-bar-theme')).toBeVisible();
  await page.locator('.top-bar-menu--open button.top-bar-link', { hasText: 'Tests' }).click();
  await expect(page.locator('.top-bar-menu--open')).toHaveCount(0);
  await expect(activePage(page, '.tests-page')).toBeVisible();
  await page.locator('.top-bar-hamburger').click();
  await page.mouse.click(500, 500);
  await expect(page.locator('.top-bar-menu--open')).toHaveCount(0);
  await page.locator('.top-bar-hamburger').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.top-bar-menu--open')).toHaveCount(0);
});

test('A-05 @phone the bottom bar has five labelled tabs and no hamburger', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.mobile-nav-tab')).toHaveText(['Roadmap', 'Study', 'Revision', 'Share', 'Me']);
  await expect(page.locator('.top-bar-hamburger')).toBeHidden();
  await expect(page.locator('button.top-bar-link').first()).toBeHidden();
  for (const tab of await page.locator('.mobile-nav-tab').all()) {
    const box = await tab.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    // The label sits under the icon.
    const icon = await tab.locator('.mobile-nav-icon').boundingBox();
    const label = await tab.locator('.mobile-nav-label').boundingBox();
    expect(label!.y).toBeGreaterThan(icon!.y + icon!.height - 2);
  }
});

test('A-06 @phone the active tab is marked and the Me tab shows the avatar', async ({ page, backend }) => {
  await openApp(page);
  await expect(page.locator('.mobile-nav-tab--active')).toHaveText('Roadmap');
  await expect(page.locator('.mobile-nav-tab--active')).toHaveAttribute('aria-current', 'page');
  // No avatar chosen: a person outline.
  await expect(page.locator('.mobile-nav-tab', { hasText: 'Me' }).locator('.avatar svg')).toBeVisible();
  backend.db.user_profiles.push({ user_id: ANN.id, display_name: 'Ann', avatar: 'emoji:🦊' });
  await page.reload();
  await page.locator('.mobile-nav').waitFor();
  await expect(page.locator('.mobile-nav-tab', { hasText: 'Me' }).locator('.avatar')).toContainText('🦊');
  await goTo(page, 'Me');
  await expect(page.locator('.mobile-nav-tab--active .mobile-nav-label')).toHaveText('Me');
  await expect(page.locator('.mobile-nav-tab--active .avatar--ring')).toBeVisible();
});

test('A-07 @phone Study opens Lessons, switches to Tests, remembers the last one and hides the switch elsewhere', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.study-switch')).toBeHidden();
  await page.locator('.mobile-nav-tab', { hasText: 'Study' }).click();
  await expect(page.locator('.study-switch-btn--active')).toHaveText('Lessons');
  await expect(activePage(page, '.lessons-page')).toBeVisible();
  await page.locator('.study-switch-btn', { hasText: 'Tests' }).click();
  await expect(activePage(page, '.tests-page')).toBeVisible();
  await expect(page.locator('.mobile-nav-tab--active')).toHaveText('Study');
  await page.locator('.mobile-nav-tab', { hasText: 'Revision' }).click();
  await expect(page.locator('.study-switch')).toBeHidden();
  await page.locator('.mobile-nav-tab', { hasText: 'Study' }).click();
  await expect(page.locator('.study-switch-btn--active')).toHaveText('Tests');
});

test('A-08 @phone the top bar keeps only brand, workspace and one Sync icon', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.top-bar-brand')).toBeVisible();
  await expect(page.locator('.top-bar-workspace-trigger')).toBeVisible();
  await expect(page.locator('.top-bar-sync')).toHaveCount(1);
  await expect(page.locator('.top-bar-me')).toBeHidden();
  await expect(page.locator('.top-bar-theme')).toBeHidden();
});

test.describe('signed out', () => {
  test.use({ user: null });
  test('A-08b @phone no Sync icon when signed out', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('.top-bar-sync')).toHaveCount(0);
  });
});

test('A-09 @phone the bottom bar never covers the end of a page', async ({ page }) => {
  await openApp(page);
  const barTop = (await page.locator('.mobile-nav').boundingBox())!.y;
  for (const label of PAGES) {
    await goTo(page, label);
    const panel = await activePanel(page).boundingBox();
    expect(panel!.y + panel!.height, `${label} panel ends above the bar`).toBeLessThanOrEqual(barTop + 1);
  }
});

test('A-10 leaving the Roadmap with unsaved changes asks first; Cancel stays, OK leaves', async ({ page, isPhone }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await goTo(page, 'Roadmap');
  await page.locator('.toolbar-btn', { hasText: 'Skill Node' }).click();
  const messages: string[] = [];
  page.once('dialog', (dialog) => { messages.push(dialog.message()); void dialog.dismiss(); });
  await goTo(page, isPhone ? 'Revision' : 'Lessons');
  expect(messages.join()).toMatch(/unsaved roadmap changes/i);
  await expect(activePage(page, '.roadmap-page')).toBeVisible();
  page.once('dialog', (dialog) => { void dialog.accept(); });
  await goTo(page, isPhone ? 'Revision' : 'Lessons');
  await expect(isPhone ? activePanel(page).locator('.tests-content') : activePage(page, '.lessons-page')).toBeVisible();
});

test('A-11 visiting every page raises no console errors', async ({ page, pageErrors }) => {
  await openApp(page);
  for (const label of PAGES) await goTo(page, label);
  expect(pageErrors).toEqual([]);
});

test('A-12 @phone crossing 768 px swaps the bottom bar and the top-bar links without a reload', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.mobile-nav')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.mobile-nav')).toBeHidden();
  await expect(page.locator('button.top-bar-link').first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(page.locator('.mobile-nav')).toBeVisible();
  await expect(page.locator('button.top-bar-link').first()).toBeHidden();
});

test('A-13 @desktop keyboard reaches the controls, activates them and Esc closes menus', async ({ page }) => {
  await openApp(page);
  const seen = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    seen.add(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.className?.toString().split(' ')[0] ?? ''));
  }
  for (const wanted of ['top-bar-link', 'top-bar-workspace-trigger', 'top-bar-icon-btn']) expect(seen, wanted).toContain(wanted);
  await page.locator('.top-bar-workspace-trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.top-bar-workspace-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.top-bar-workspace-menu')).toBeHidden();
  await page.locator('.top-bar-link', { hasText: 'Tests' }).focus();
  await page.keyboard.press('Enter');
  await expect(activePage(page, '.tests-page')).toBeVisible();
});

test('A-14 a reload starts on the Roadmap again and the Study tab on Lessons', async ({ page, isPhone }) => {
  await openApp(page);
  await goTo(page, 'Tests');
  await page.reload();
  await page.locator('.top-bar').waitFor();
  await expect(activePage(page, '.roadmap-page')).toBeVisible();
  if (isPhone) {
    await page.locator('.mobile-nav-tab', { hasText: 'Study' }).click();
    await expect(page.locator('.study-switch-btn--active')).toHaveText('Lessons');
  }
});

test('A-15 no page scrolls sideways', async ({ page }) => {
  await openApp(page);
  for (const label of PAGES) {
    await goTo(page, label);
    expect(await scrollsSideways(page), label).toBe(false);
  }
});
