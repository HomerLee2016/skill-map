// B. Theme
import { test, expect } from './support/test';
import { goTo, openApp } from './support/app';

const isDark = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.classList.contains('app-shell-dark'));

test.describe('a first-time visitor', () => {
  test.use({ storedTheme: null });
  test('B-01 starts in dark', async ({ page }) => {
    await openApp(page);
    expect(await isDark(page)).toBe(true);
  });
});

test('B-02 the Light / Dark / Device cards switch the whole app and show the selection', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const cards = page.locator('.me-theme');
  await expect(cards).toHaveText(['Light', 'Dark', 'Device']);
  await cards.filter({ hasText: 'Light' }).click();
  expect(await isDark(page)).toBe(false);
  await expect(page.locator('.me-theme--selected')).toHaveText('Light');
  await expect(cards.filter({ hasText: 'Light' })).toHaveAttribute('aria-checked', 'true');
  await expect(cards.filter({ hasText: 'Dark' })).toHaveAttribute('aria-checked', 'false');
  await cards.filter({ hasText: 'Dark' }).click();
  expect(await isDark(page)).toBe(true);
  await expect(page.locator('.me-theme--selected')).toHaveText('Dark');
  // The page body really changes colour, not just a class.
  const background = await page.evaluate(() => getComputedStyle(document.querySelector('.app-layout')!).backgroundColor);
  await cards.filter({ hasText: 'Light' }).click();
  const lightBackground = await page.evaluate(() => getComputedStyle(document.querySelector('.app-layout')!).backgroundColor);
  expect(lightBackground).not.toBe(background);
});

test('B-03 @desktop the top-bar toggle and the Me cards stay in step', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const before = await isDark(page);
  await page.locator('.top-bar-theme').click();
  expect(await isDark(page)).toBe(!before);
  await expect(page.locator('.me-theme--selected')).toHaveText(before ? 'Light' : 'Dark');
  await page.locator('.me-theme', { hasText: before ? 'Dark' : 'Light' }).click();
  expect(await isDark(page)).toBe(before);
});

test('B-04 Device follows the system setting and updates live', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.locator('.me-theme', { hasText: 'Device' }).click();
  await expect(page.locator('.me-theme--selected')).toHaveText('Device');
  expect(await isDark(page)).toBe(true);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => isDark(page)).toBe(false);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => isDark(page)).toBe(true);
});

test('B-05 the choice survives a reload', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await page.locator('.me-theme', { hasText: 'Light' }).click();
  await page.reload();
  await page.locator('.top-bar').waitFor();
  expect(await isDark(page)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('skill-map-theme'))).toBe('light');
});

test.describe('a corrupt stored value', () => {
  test.use({ storedTheme: 'neon-pink' });
  test('B-05b falls back to dark', async ({ page }) => {
    await openApp(page);
    expect(await isDark(page)).toBe(true);
  });
});

test.describe('storage blocked', () => {
  test.use({ user: null, storedTheme: null });
  test('B-06 the app renders and switching theme works for the session', async ({ page, pageErrors }) => {
    await page.addInitScript(() => {
      const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };
      Object.defineProperty(window, 'localStorage', { get: blocked });
    });
    await openApp(page);
    await goTo(page, 'Me');
    await page.locator('.me-theme', { hasText: 'Light' }).click();
    expect(await isDark(page)).toBe(false);
    await page.locator('.me-theme', { hasText: 'Dark' }).click();
    expect(await isDark(page)).toBe(true);
    expect(pageErrors).toEqual([]);
  });
});
