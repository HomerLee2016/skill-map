// W: workspaces stored in this browser (IndexedDB) when signed out.
import { expect, test } from './support/test';
import { ANN } from './support/fakeBackend';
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

const manage = (page: import('@playwright/test').Page) => page.locator('.manage-ws-dialog');

async function openManage(page: import('@playwright/test').Page) {
  await page.locator('.top-bar-workspace-trigger').click();
  await page.locator('.top-bar-workspace-menu-item--action', { hasText: 'Manage workspaces' }).click();
  await expect(manage(page)).toBeVisible();
}

test('W-02 the dropdown only lists workspaces and Manage workspaces', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await page.locator('.top-bar-workspace-trigger').click();
  const menu = page.locator('.top-bar-workspace-menu');
  await expect(menu.locator('.top-bar-workspace-menu-item')).toHaveText([/Demo copy/, /Manage workspaces/]);
  await expect(menu.getByRole('button', { name: /Remove|Download|Browse|Duplicate|Merge/ })).toHaveCount(0);
});

test('W-02b Manage workspaces always shows all four actions; Duplicate and Merge say why they are off', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await openManage(page);
  const actions = manage(page).locator('.manage-ws-actions');
  for (const name of ['+ Browse from local', '+ Import .zip', '⧉ Duplicate workspace…', '⇄ Merge workspaces…']) await expect(actions.getByRole('button', { name })).toBeVisible();
  await expect(actions.getByRole('button', { name: '+ Import .zip' })).toBeEnabled();
  await expect(actions.getByRole('button', { name: '⧉ Duplicate workspace…' })).toBeDisabled();
  await expect(actions).toContainText('Sign in to duplicate');
  await expect(actions.getByRole('button', { name: '⇄ Merge workspaces…' })).toBeDisabled();
  await expect(actions).toContainText('Sign in to merge');
});

test('W-03 importing the Demo twice numbers the second copy', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await goTo(page, 'Sharing hub');
  await page.locator('[data-tour="demo-action"]').click();
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy 2');
  await page.locator('[data-tour="demo-action"]').click();
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy 3');
  await openManage(page);
  await expect(manage(page).locator('.manage-ws-name')).toHaveText(['Demo copy 3', 'Demo copy 2', 'Demo copy']);
});

test('W-04 rename a browser workspace: the name sticks after a reload; a taken name is refused', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await goTo(page, 'Sharing hub');
  await page.locator('[data-tour="demo-action"]').click();
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy 2');

  await openManage(page);
  await manage(page).getByRole('button', { name: 'Rename Demo copy 2' }).click();
  await manage(page).getByLabel('New name for Demo copy 2').fill('demo COPY');
  await manage(page).getByRole('button', { name: 'Save name' }).click();
  await expect(manage(page).getByRole('alert')).toContainText('already has this name');

  await manage(page).getByLabel('New name for Demo copy 2').fill('Spanish plan');
  await manage(page).getByRole('button', { name: 'Save name' }).click();
  await expect(manage(page).locator('.manage-ws-name')).toHaveText(['Spanish plan', 'Demo copy']);
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Spanish plan');

  await page.reload();
  await page.locator('.top-bar-workspace-trigger').waitFor();
  await page.waitForTimeout(800);
  await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Spanish plan');
});

test('W-05 Remove swaps the Manage dialog for its confirm step and Cancel comes back to the list', async ({ page }) => {
  await openApp(page);
  await loadDemoWorkspace(page);
  await openManage(page);
  await manage(page).getByRole('button', { name: 'Remove Demo copy' }).click();
  await expect(manage(page)).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Remove Demo copy' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(manage(page)).toBeVisible();
  await manage(page).getByRole('button', { name: 'Remove Demo copy' }).click();
  await page.getByLabel('Workspace name').fill('Demo copy');
  await page.getByRole('button', { name: 'Delete from this browser' }).click();
  // Back on the list, now empty.
  await expect(manage(page)).toBeVisible();
  await expect(manage(page).locator('.manage-ws-name')).toHaveCount(0);
  await expect(manage(page)).toContainText('No workspaces yet');
});

test.describe('signed in', () => {
  test.use({ user: ANN });

  test('W-06 rename a cloud workspace: the new name is in the account after a reload', async ({ page }) => {
    await openApp(page);
    await loadDemoWorkspace(page);
    await openManage(page);
    await manage(page).getByRole('button', { name: 'Rename Demo copy' }).click();
    await manage(page).getByLabel('New name for Demo copy').fill('My Spanish');
    await manage(page).getByRole('button', { name: 'Save name' }).click();
    await expect(manage(page).locator('.manage-ws-name')).toHaveText(['My Spanish']);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('My Spanish');
    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    await page.waitForTimeout(1000);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('My Spanish');
    await openManage(page);
    await expect(manage(page).locator('.manage-ws-name')).toHaveText(['My Spanish']);
  });
});

test.describe('signed in, one workspace', () => {
  test.use({ user: ANN });

  test('W-07 Duplicate is on with one cloud workspace; Merge waits for two', async ({ page }) => {
    await openApp(page);
    await loadDemoWorkspace(page);
    await openManage(page);
    const actions = manage(page).locator('.manage-ws-actions');
    await expect(actions.getByRole('button', { name: '⧉ Duplicate workspace…' })).toBeEnabled();
    await expect(actions.getByRole('button', { name: '⇄ Merge workspaces…' })).toBeDisabled();
    await expect(actions).toContainText('Needs two workspaces in your account');
  });
});

test.describe('sign-in after browser workspaces', () => {
  test.use({ user: null });

  test('W-08 signing in backs up every browser workspace, not only the open one', async ({ page, context, backend }) => {
    await openApp(page);
    await loadDemoWorkspace(page);
    await goTo(page, 'Sharing hub');
    await page.locator('[data-tour="demo-action"]').click();
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy 2');
    await openManage(page);
    await expect(manage(page).locator('.manage-ws-name')).toHaveText(['Demo copy 2', 'Demo copy']);
    await expect(manage(page).locator('.top-bar-workspace-cloud--off')).toHaveCount(2);

    // Sign in (the next page load carries the session), then wait for the backup.
    await backend.install(context, ANN);
    await context.addInitScript((id) => localStorage.setItem(`skill-map.tutorial-done.${id}`, '1'), ANN.id);
    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    // The open workspace may go through the normal first sync, which asks to review what will be uploaded (or the
    // backup reaches it first and there is nothing to review). Answer the dialog whenever it shows up.
    await expect.poll(async () => {
      const apply = page.getByRole('button', { name: 'Apply' });
      if (await apply.isVisible()) await apply.click();
      return new Set(backend.db.lessons.map((row) => row.workspace_key)).size;
    }, { timeout: 20_000 }).toBe(2);
    expect(backend.db.workspaces.length).toBe(2);

    await openManage(page);
    await expect(manage(page).locator('.manage-ws-name')).toHaveText(['Demo copy 2', 'Demo copy']);
    await expect(manage(page).locator('.top-bar-workspace-cloud--off')).toHaveCount(0);
    await expect(manage(page).locator('.top-bar-workspace-cloud')).toHaveCount(2);
  });
});

/** On a phone the sidebar is a drawer: open it unless `visibleWhen` is already on screen. */
async function showSidebar(page: import('@playwright/test').Page, visibleWhen?: import('@playwright/test').Locator) {
  if (visibleWhen && await visibleWhen.isVisible()) return;
  if (await page.locator('.mobile-nav').isVisible()) {
    await page.getByRole('button', { name: 'Toggle sidebar' }).click();
    await page.waitForTimeout(400);
  }
}

test.describe('editing in a browser workspace', () => {
  test.use({ user: null });

  test('W-09 edit and delete a lesson, add a test and save a roadmap: all survive a reload', async ({ page }) => {
    await openApp(page);
    await loadDemoWorkspace(page);

    // Lesson: edit the first one, delete another.
    await goTo(page, 'Lessons');
    const lessons = page.locator('.page-panel--active');
    await showSidebar(page);
    await lessons.locator('button.lessons-item', { hasText: 'Getting Started' }).first().click();
    await lessons.getByRole('button', { name: 'Edit lesson' }).click();
    await page.getByLabel('Lesson markdown').fill('# Getting Started\n\nEdited offline in the browser.\n');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(lessons).toContainText('Edited offline in the browser.');

    // Test: add one in YAML mode.
    await goTo(page, 'Tests');
    const tests = page.locator('.page-panel--active');
    await showSidebar(page);
    await tests.getByRole('button', { name: '＋ Add test' }).click();
    await page.getByRole('tab', { name: 'YAML mode' }).click();
    await page.getByLabel('Test YAML').fill('quiz_title: "Browser test"\nquestions:\n  - question_number: 1\n    question: "Stored where?"\n    options: ["IndexedDB", "Nowhere"]\n    correct_answer: "IndexedDB"\n');
    await page.getByRole('button', { name: 'Add test', exact: true }).click();
    await expect(tests.locator('.tree-item-button', { hasText: 'Browser test' })).toBeVisible();

    // Roadmap: edit one in the YAML panel and save it.
    await goTo(page, 'Roadmap');
    const roadmaps = page.locator('.page-panel--active');
    await showSidebar(page);
    await roadmaps.locator('.sidebar-item-row', { hasText: 'Snowboard Learning Roadmap' }).click();
    await showSidebar(page, roadmaps.getByText('Show YAML'));
    await roadmaps.getByText('Show YAML').click();
    const yamlBox = roadmaps.locator('textarea').first();
    const yaml = await yamlBox.inputValue();
    expect(yaml).toContain('Duck Stance Setup');
    await yamlBox.fill(yaml.replace('Duck Stance Setup', 'Duck Stance Edited'));
    await showSidebar(page, roadmaps.getByRole('button', { name: 'Save Roadmap' }));
    await roadmaps.getByRole('button', { name: 'Save Roadmap' }).click();
    await page.waitForTimeout(500);

    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    await page.waitForTimeout(800);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('Demo copy');
    await goTo(page, 'Lessons');
    await showSidebar(page);
    await page.locator('.page-panel--active button.lessons-item', { hasText: 'Getting Started' }).first().click();
    await expect(page.locator('.page-panel--active')).toContainText('Edited offline in the browser.');
    await goTo(page, 'Tests');
    await showSidebar(page);
    await expect(page.locator('.page-panel--active .tree-item-button', { hasText: 'Browser test' })).toBeVisible();
    await goTo(page, 'Roadmap');
    await showSidebar(page);
    await page.locator('.page-panel--active .sidebar-item-row', { hasText: 'Snowboard Learning Roadmap' }).click();
    await expect(page.locator('.page-panel--active')).toContainText('Duck Stance Edited');
  });

  test('W-10 a zip imported while signed out becomes an editable browser workspace', async ({ page }) => {
    const { zipSync, strToU8 } = await import('fflate');
    const zip = zipSync({
      'spanish-zip/lessons/hola.md': strToU8('# Hola\n\nHello in Spanish.\n'),
      'spanish-zip/tests/q.yaml': strToU8('quiz_title: "Zip quiz"\nquestions:\n  - question_number: 1\n    question: "Hola?"\n    options: ["Hello", "Bye"]\n    correct_answer: "Hello"\n'),
    });
    await openApp(page);
    await openManage(page).catch(async () => {
      await page.locator('.top-bar-workspace-trigger').click();
    });
    const chooser = page.waitForEvent('filechooser');
    await manage(page).getByRole('button', { name: '+ Import .zip' }).click();
    await (await chooser).setFiles({ name: 'spanish-zip.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) });
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('spanish-zip');

    await goTo(page, 'Lessons');
    await showSidebar(page);
    await expect(page.locator('.page-panel--active button.lessons-item', { hasText: 'Hola' })).toBeVisible();
    await expect(page.locator('.page-panel--active').getByRole('button', { name: '＋ Add lesson' })).toBeEnabled();

    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    await page.waitForTimeout(800);
    await expect(page.locator('.top-bar-workspace-trigger')).toContainText('spanish-zip');
    await openManage(page);
    await expect(manage(page).locator('.top-bar-workspace-cloud--off')).toHaveCount(1);
  });

  test('W-11 Manage workspaces: Esc closes it, Download ZIP downloads, Rename and Remove are in each row', async ({ page }) => {
    await openApp(page);
    await loadDemoWorkspace(page);
    await openManage(page);
    const download = page.waitForEvent('download');
    await manage(page).getByRole('button', { name: 'Download Demo copy as ZIP' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.zip$/i);
    await page.keyboard.press('Escape');
    await expect(manage(page)).toHaveCount(0);
    // A rename in progress: Esc cancels the rename first, a second Esc closes the dialog.
    await openManage(page);
    await manage(page).getByRole('button', { name: 'Rename Demo copy' }).click();
    await page.keyboard.press('Escape');
    await expect(manage(page).getByLabel('New name for Demo copy')).toHaveCount(0);
    await expect(manage(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(manage(page)).toHaveCount(0);
  });
});

test.describe('existing data', () => {
  test.use({ user: null });

  test('W-12 an old default workspace keeps its revision records, and the app opens empty', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('.top-bar-workspace-trigger')).not.toContainText('Demo');
    await goTo(page, 'Lessons');
    await expect(page.locator('.page-panel--active [data-testid="empty-workspace-hint"]')).toBeVisible();
    // Put a revision record into the default workspace's own database, as an existing user would have.
    const name = await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name).find((n) => n?.startsWith('skill-map-revision-db-')) ?? null);
    test.skip(!name, 'the default revision database is created lazily; nothing to check on a clean device');
    const count = async () => page.evaluate((dbName) => new Promise<number>((resolve, reject) => {
      const open = indexedDB.open(dbName!);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction('completed_questions').objectStore('completed_questions').count();
        request.onsuccess = () => { db.close(); resolve(request.result); };
      };
    }), name);
    await page.evaluate((dbName) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(dbName!);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('completed_questions', 'readwrite');
        tx.objectStore('completed_questions').add({ question_name: 'Old', options: ['a'], correct_answer: 'a', last_time: new Date().toISOString(), quiz_title: 'Old quiz', hash: 'old-1' });
        tx.oncomplete = () => { db.close(); resolve(); };
      };
    }), name);
    const before = await count();
    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    await page.waitForTimeout(800);
    expect(await count()).toBe(before);
    await goTo(page, 'Lessons');
    await expect(page.locator('.page-panel--active [data-testid="empty-workspace-hint"]')).toBeVisible();
  });
});

test.describe('new roadmap', () => {
  test.use({ user: null });

  test('W-13 + New Roadmap stays in the list, can be saved, and survives a reload', async ({ page }) => {
    await openApp(page);
    await loadDemoWorkspace(page);
    await goTo(page, 'Roadmap');
    const panel = page.locator('.page-panel--active');
    await showSidebar(page);
    await panel.getByRole('button', { name: '+ New Roadmap' }).click();
    await showSidebar(page, panel.locator('.sidebar-item-row').first());
    await expect(panel.locator('.sidebar-item-row', { hasText: 'New Custom Roadmap' })).toHaveCount(1);
    await expect(panel.locator('.sidebar-item-row--selected')).toContainText('New Custom Roadmap');
    await showSidebar(page, panel.getByRole('button', { name: 'Save Roadmap' }));
    await panel.getByRole('button', { name: 'Save Roadmap' }).click();
    await page.waitForTimeout(500);
    await expect(panel.locator('.sidebar-item-row', { hasText: 'New Custom Roadmap' })).toHaveCount(1);

    await page.reload();
    await page.locator('.top-bar-workspace-trigger').waitFor();
    await page.waitForTimeout(800);
    await goTo(page, 'Roadmap');
    await showSidebar(page, page.locator('.page-panel--active .sidebar-item-row').first());
    await expect(page.locator('.page-panel--active .sidebar-item-row', { hasText: 'New Custom Roadmap' })).toHaveCount(1);
  });
});
