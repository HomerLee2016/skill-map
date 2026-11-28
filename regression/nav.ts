// Shared navigation helpers for the browser regression scripts.
// Phones (<= 768px) use the bottom bar; wider screens use the top bar links.
import type { Page } from 'playwright';

/** Opens a page by its top-bar name: Roadmap, Lessons, Tests, Revision, Sharing hub or Admin. */
export async function openPageByName(page: Page, label: string): Promise<void> {
  const bar = page.locator('.mobile-nav');
  if (await bar.isVisible()) {
    const tab = label === 'Lessons' || label === 'Tests' ? 'Study' : label === 'Sharing hub' ? 'Share' : label === 'Admin' ? 'Me' : label;
    await bar.locator('.mobile-nav-tab', { hasText: new RegExp(`^${tab}$`) }).click();
    if (tab === 'Study') await page.locator('.study-switch-btn', { hasText: new RegExp(`^${label}$`) }).click();
    if (label === 'Admin') await page.locator('.me-row--button', { hasText: 'Admin' }).click();
  } else {
    await page.locator('button.top-bar-link', { hasText: label }).click();
  }
  await page.waitForTimeout(500);
}

/** Presses the Sync icon in the top bar (phone and desktop). */
export async function pressSync(page: Page): Promise<void> {
  await page.locator('button[aria-label="Sync now"]').click();
}
