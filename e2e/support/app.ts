import type { Page } from '@playwright/test';
import { expect } from './test';

export const isPhoneWidth = (page: Page) => (page.viewportSize()?.width ?? 1280) <= 768;

/** Opens the app and waits until the workspace has finished loading. */
export async function openApp(page: Page) {
  await page.goto('/');
  await page.locator('.top-bar').waitFor();
  await expect(page.locator('.top-bar-workspace-trigger')).not.toContainText('Loading');
  // Cloud sync and profile loading settle shortly after first paint.
  await page.waitForTimeout(600);
}

/** Opens a page by its name: Roadmap, Lessons, Tests, Revision, Sharing hub, Me or Admin (phone bottom bar or desktop top bar). */
export async function goTo(page: Page, label: 'Roadmap' | 'Lessons' | 'Tests' | 'Revision' | 'Sharing hub' | 'Me' | 'Admin') {
  const bar = page.locator('.mobile-nav');
  if (await bar.isVisible()) {
    const tab = label === 'Lessons' || label === 'Tests' ? 'Study' : label === 'Sharing hub' ? 'Share' : label === 'Admin' ? 'Me' : label;
    await bar.locator('.mobile-nav-tab').filter({ has: page.locator('.mobile-nav-label', { hasText: new RegExp(`^${tab}$`) }) }).click();
    if (tab === 'Study') await page.locator('.study-switch-btn', { hasText: new RegExp(`^${label}$`) }).click();
    if (label === 'Admin') await page.locator('.me-row--button', { hasText: 'Admin' }).click();
  } else if (label === 'Me') {
    await page.locator('.top-bar-me').click();
  } else {
    await page.locator('button.top-bar-link', { hasText: new RegExp(`^${label}$`) }).click();
  }
  await page.waitForTimeout(250);
}

/** The visible page panel (pages stay mounted but hidden). */
export const activePanel = (page: Page) => page.locator('.page-panel--active');

/** One page's root inside the visible panel, e.g. activePage(page, '.tests-page'). Revision reuses some page classes. */
export const activePage = (page: Page, selector: string) => page.locator(`.page-panel--active ${selector}`);

/** True when the page scrolls sideways (it never should). */
export const scrollsSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

/**
 * Makes a folder in the browser's private file system and answers the folder picker with it, so a test can use a real
 * "local folder" workspace. files: { 'lessons/a.md': '# A', 'tests/q.yaml': '...' }
 */
export async function pickLocalFolder(page: Page, name: string, files: Record<string, string>) {
  await page.evaluate(async ({ name, files }) => {
    const root = await navigator.storage.getDirectory();
    const workspace = await root.getDirectoryHandle(name, { create: true });
    for (const [path, text] of Object.entries(files)) {
      const parts = path.split('/');
      let dir = workspace;
      for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
      const file = await dir.getFileHandle(parts[parts.length - 1], { create: true });
      const writable = await file.createWritable();
      await writable.write(text);
      await writable.close();
    }
    (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(name);
  }, { name, files });
  await page.locator('.top-bar-workspace-trigger').click();
  await page.locator('.top-bar-workspace-menu-item--action', { hasText: 'Browse from local' }).click();
  await expect(page.locator('.top-bar-workspace-label')).toHaveText(name, { timeout: 15_000 });
  await page.waitForTimeout(1500);
}

export const QUIZ_YAML = (title: string, ...questions: string[]) =>
  `quiz_title: ${title}\nquestions:\n${questions.map((question, index) => `  - question_number: ${index + 1}\n    question: "${question}"\n    options: ["A", "B", "C"]\n    correct_answer: "A"\n`).join('')}`;

/**
 * Loads the built-in sample content: signed in it imports a copy of the Demo into a new workspace, signed out it opens the
 * read-only Demo. The default workspace itself is empty.
 */
export async function loadDemoWorkspace(page: Page) {
  await goTo(page, 'Sharing hub');
  const action = page.locator('.page-panel--active [data-tour="demo-action"]');
  const label = (await action.innerText()).trim();
  await action.click();
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText(label === 'Import copy' ? 'Demo copy' : 'Demo');
  await page.waitForTimeout(400);
}
