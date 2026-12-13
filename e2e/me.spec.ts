// J. Me page and profile
import { Buffer } from 'node:buffer';
import { ANN, BO } from './support/fakeBackend';
import { test, expect } from './support/test';
import { goTo, openApp, scrollsSideways } from './support/app';
import type { Page } from '@playwright/test';

const profile = (backend: import('./support/fakeBackend').FakeBackend) => backend.db.user_profiles[0];

async function pngBuffer(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#2563eb'; context.fillRect(0, 0, width, height);
    context.fillStyle = '#f59e0b'; context.beginPath(); context.arc(width / 2, height / 2, Math.min(width, height) / 3, 0, 7); context.fill();
    return canvas.toDataURL('image/png').split(',')[1];
  }, { width, height });
  return Buffer.from(base64, 'base64');
}

const imageSize = (page: Page, src: string) => page.evaluate((url) => new Promise<[number, number]>((resolve) => { const img = new Image(); img.onload = () => resolve([img.width, img.height]); img.src = url; }), src);

test('J-01 signed in: avatar, name and email; the name falls back to the Google name', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await expect(page.locator('.me-name')).toHaveText('Ann Google');
  await expect(page.locator('.me-email')).toHaveText(ANN.email);
  await expect(page.locator('.me-header .avatar svg')).toBeVisible();
});

test.describe('no Google name', () => {
  test.use({ user: BO });
  test('J-01b falls back to Anonymous and never shows the email as the name', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'Me');
    await expect(page.locator('.me-name')).toHaveText('Anonymous');
  });
});

test('J-02 picking a preset avatar saves it and shows it everywhere', async ({ page, backend, isPhone }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const choices = page.locator('.me-avatars [role=radio]');
  await expect(choices).toHaveCount(5);
  await page.locator('.me-avatar-choice[aria-label="Avatar 🦊"]').click();
  await expect.poll(() => profile(backend)?.avatar).toBe('emoji:🦊');
  await expect(page.locator('.me-avatar-choice[aria-label="Avatar 🦊"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.me-avatar-choice[aria-label="Avatar 🐼"]')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('.me-header .avatar')).toContainText('🦊');
  await expect(isPhone ? page.locator('.mobile-nav-tab .avatar').last() : page.locator('.top-bar-me .avatar')).toContainText('🦊');
});

const upload = (page: Page, buffer: Buffer, name = 'pic.png') => page.locator('.me-avatars input[type=file]').setInputFiles({ name, mimeType: 'image/png', buffer });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Crop profile picture' });

test('J-03 choosing a picture opens the crop dialog; Save stores a 256x256 JPEG', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await upload(page, await pngBuffer(page, 2000, 1000));
  await expect(dialog(page)).toBeVisible();
  expect(backend.db.user_profiles).toHaveLength(0);
  await dialog(page).getByRole('button', { name: 'Save picture' }).click();
  await expect.poll(() => String(profile(backend)?.avatar ?? '')).toMatch(/^data:image\/jpeg;base64,/);
  expect(await imageSize(page, String(profile(backend).avatar))).toEqual([256, 256]);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('.me-header .avatar img')).toBeVisible();
  const radius = await page.locator('.me-header .avatar').evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  expect(radius).toBe('50%');
});

test('J-03b Cancel (and Esc) discard the picture and change nothing', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await upload(page, await pngBuffer(page, 400, 400));
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await upload(page, await pngBuffer(page, 400, 400));
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  expect(backend.db.user_profiles).toHaveLength(0);
});

test('J-03c zoom and drag change what is cut out, and the picture always covers the circle', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await upload(page, await pngBuffer(page, 2000, 1000));
  const image = dialog(page).locator('.crop-image');
  const stage = dialog(page).locator('.crop-stage');
  await expect(image).toBeVisible();
  const before = await image.boundingBox();
  await dialog(page).getByRole('slider', { name: 'Zoom' }).fill('2');
  const zoomed = await image.boundingBox();
  expect(zoomed!.width).toBeCloseTo(before!.width * 2, 0);
  // Drag far to the right: the picture stops at the circle edge instead of leaving a gap.
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 600, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const moved = (await image.boundingBox())!;
  const ring = (await dialog(page).locator('.crop-ring').boundingBox())!;
  expect(moved.x).toBeLessThanOrEqual(ring.x + 1);
  expect(moved.x + moved.width).toBeGreaterThanOrEqual(ring.x + ring.width - 1);
  // Mouse wheel zooms too.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 300);
  expect((await image.boundingBox())!.width).toBeLessThan(moved.width);
  await dialog(page).getByRole('button', { name: 'Save picture' }).click();
  await expect.poll(() => String(profile(backend)?.avatar ?? '')).toMatch(/^data:image\/jpeg/);
});

test('J-03d files that are not usable pictures give a plain message and change nothing', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const input = page.locator('.me-avatars input[type=file]');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.locator('[role=alert]')).toContainText('Pick an image file');
  await input.setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('this is not a png at all') });
  await expect(page.locator('[role=alert]')).toBeVisible();
  await input.setInputFiles({ name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) });
  await expect(page.locator('[role=alert]')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(backend.db.user_profiles).toHaveLength(0);
});

test('J-04 display name: Save only when changed, Enter saves, empty falls back, 100 character limit, unicode', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const input = page.locator('input[aria-label="Display name"]');
  const save = page.locator('.me-name-row .toolbar-btn--primary');
  await expect(save).toHaveCount(0);
  await input.fill('Homer L');
  await expect(save).toHaveText('Save');
  await save.click();
  await expect.poll(() => profile(backend)?.display_name).toBe('Homer L');
  await expect(page.locator('.me-name')).toHaveText('Homer L');
  await expect(save).toHaveCount(0);
  // Enter saves; unicode and emoji are kept.
  await input.fill('Hömer 日本語 🦊');
  await input.press('Enter');
  await expect.poll(() => profile(backend)?.display_name).toBe('Hömer 日本語 🦊');
  await expect(save).toHaveCount(0);
  // 100 character limit.
  await input.fill('x'.repeat(150));
  expect(await input.inputValue()).toHaveLength(100);
  await input.press('Enter');
  await expect.poll(() => String(profile(backend)?.display_name).length).toBe(100);
  await expect(save).toHaveCount(0);
  // Empty goes back to the Google name.
  await input.fill('');
  await save.click();
  await expect.poll(() => profile(backend)?.display_name).toBeNull();
  await expect(page.locator('.me-name')).toHaveText('Ann Google');
});

test('J-05 a failed save says why and changes nothing', async ({ page, backend }) => {
  await openApp(page);
  await goTo(page, 'Me');
  backend.fail('POST', 'user_profiles', 404, 'relation "public.user_profiles" does not exist');
  await page.locator('input[aria-label="Display name"]').fill('Nope');
  await page.locator('.me-name-row .toolbar-btn--primary').click();
  await expect(page.locator('[role=alert]')).toContainText('database script');
  await expect(page.locator('[role=alert]')).toContainText('Nothing was changed');
  await expect(page.locator('.me-name')).toHaveText('Ann Google');
  backend.fail('POST', 'user_profiles', 500, 'boom');
  await page.locator('.me-avatar-choice[aria-label="Avatar 🐼"]').click();
  await expect(page.locator('[role=alert]')).toContainText('boom');
  await expect(page.locator('.me-avatar-choice[aria-label="Avatar 🐼"]')).toHaveAttribute('aria-checked', 'false');
  expect(backend.db.user_profiles).toHaveLength(0);
});

test('J-06 auto sync toggle persists and Last synced shows a time', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  const toggle = page.locator('.me-row', { hasText: 'Auto sync' }).locator('input');
  await expect(toggle).toBeChecked();
  await toggle.evaluate((el: HTMLInputElement) => el.click());
  await expect(toggle).not.toBeChecked();
  await page.reload();
  await page.locator('.top-bar').waitFor();
  await goTo(page, 'Me');
  await expect(page.locator('.me-row', { hasText: 'Auto sync' }).locator('input')).not.toBeChecked();
  await expect(page.locator('.me-row', { hasText: 'Last synced' })).toContainText(/just now|min ago|not yet/);
});

test.describe('admin', () => {
  test.use({ admin: true });
  test('J-07a the Admin row is shown to an admin and opens the Admin page', async ({ page, isPhone }) => {
    await openApp(page);
    await goTo(page, 'Me');
    await page.locator('.me-row--button', { hasText: 'Admin' }).click();
    await expect(page.locator('.page-panel--active .sharing-title')).toHaveText('Admin');
    if (isPhone) await expect(page.locator('.mobile-nav-tab--active .mobile-nav-label')).toHaveText('Me');
  });
});

test('J-07b the Admin row is not shown to a normal user', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await expect(page.locator('.me-row--button', { hasText: 'Admin' })).toHaveCount(0);
});

test('J-08 Sign out returns to the signed-out Me and removes Sync', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  await page.locator('.toolbar-btn', { hasText: 'Sign out' }).click();
  await expect(page.locator('.me-page .toolbar-btn--primary', { hasText: 'Sign in with Google' })).toBeVisible();
  await expect(page.locator('.me-theme')).toHaveCount(3);
  await expect(page.locator('input[aria-label="Display name"]')).toHaveCount(0);
  await expect(page.locator('.top-bar-sync')).toHaveCount(0);
});

test.describe('signed out', () => {
  test.use({ user: null });
  test('J-09 Me shows only Sign in, the theme cards and Replay tutorial', async ({ page, pageErrors }) => {
    await openApp(page);
    await goTo(page, 'Me');
    await expect(page.locator('.me-page .toolbar-btn--primary')).toHaveText('Sign in with Google');
    await expect(page.locator('.me-heading')).toHaveText(['Theme', 'Tutorial']);
    expect(pageErrors).toEqual([]);
  });
});

test('J-10 @phone Me does not scroll sideways and Sign out can be reached above the bottom bar', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Me');
  expect(await scrollsSideways(page)).toBe(false);
  const signOut = page.locator('.me-page .toolbar-btn', { hasText: 'Sign out' });
  await signOut.scrollIntoViewIfNeeded();
  const barTop = (await page.locator('.mobile-nav').boundingBox())!.y;
  const box = (await signOut.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(barTop + 1);
});

test('J-11 @desktop the Me button opens the page, shows the active ring and there is no dropdown', async ({ page }) => {
  await openApp(page);
  await page.locator('.top-bar-me').click();
  await expect(page.locator('.page-panel--active .me-page')).toBeVisible();
  await expect(page.locator('.top-bar-me')).toHaveClass(/top-bar-me--active/);
  await expect(page.locator('.top-bar-user-menu')).toHaveCount(0);
  await page.locator('button.top-bar-link', { hasText: 'Lessons' }).click();
  await expect(page.locator('.top-bar-me')).not.toHaveClass(/top-bar-me--active/);
});
