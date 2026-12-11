// K. Sync conflict dialog: "Ignore this device…" treats this browser as a new device (cloud copy only).
import { ANN } from './support/fakeBackend';
import { test, expect } from './support/test';
import { goTo, openApp, pickLocalFolder } from './support/app';

// Set QA_SHOTS=<dir> to also save screenshots of each step (never committed).
const shot = async (page: import('@playwright/test').Page, name: string, projectName: string) => {
  if (process.env.QA_SHOTS) await page.screenshot({ path: `${process.env.QA_SHOTS}/${projectName}-${name}.png` });
};

test('K-01 ignore this device: confirm step, cloud copy only, folder not uploaded', async ({ page, backend }, testInfo) => {
  await openApp(page);
  const workspaceKey = await page.evaluate(() => {
    const hash = (input: string) => { let h = 0; for (let i = 0; i < input.length; i += 1) { h = (h << 5) - h + input.charCodeAt(i); h |= 0; } return (h >>> 0).toString(16).padStart(8, '0'); };
    return `workspace-${hash('mine')}`;
  });
  backend.db.workspaces.push({ user_id: ANN.id, key: workspaceKey, name: 'mine' });
  backend.db.lessons.push({ user_id: ANN.id, workspace_key: workspaceKey, id: 'cloud-lesson', title: 'Cloud lesson', content: '# Cloud lesson\n\nFrom the cloud.', updated_at: '2026-12-01T00:00:00Z' });

  await pickLocalFolder(page, 'mine', {
    'lessons/local-one.md': '# Local one\n\nOnly here.',
    'lessons/local-two.md': '# Local two\n\nOnly here too.',
  });
  const dialog = page.locator('.sync-conflict-dialog');
  await expect(dialog).toContainText('Two copies found');
  await shot(page, '1-conflict', testInfo.project.name);

  // Step 1 of the flow: the button opens the confirm inside the same dialog (never a second modal).
  await dialog.getByRole('button', { name: 'Ignore this device…' }).click();
  await expect(dialog).toContainText("Ignore this device's data?");
  await expect(page.locator('.modal-dialog')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: 'Ignore this device', exact: true })).toHaveClass(/toolbar-btn--danger/);
  await shot(page, '2-confirm', testInfo.project.name);

  // Cancel goes back; nothing changed.
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toContainText('Two copies found');
  await dialog.getByRole('button', { name: 'Ignore this device…' }).click();

  // The backup button downloads the workspace zip and the revision JSON.
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await dialog.getByRole('button', { name: 'Download backup first' }).click();
  await expect(dialog).toContainText('Backup downloaded.');
  expect(downloads.some((name) => name.endsWith('.zip'))).toBe(true);
  expect(downloads.some((name) => name.startsWith('revision-data-'))).toBe(true);
  await shot(page, '3-backed-up', testInfo.project.name);

  await dialog.getByRole('button', { name: 'Ignore this device', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(1500);

  await goTo(page, 'Lessons');
  await expect(page.locator('.page-panel--active')).toContainText('Cloud lesson');
  await expect(page.locator('.page-panel--active')).not.toContainText('Local one');
  await shot(page, '4-after-lessons', testInfo.project.name);
  // The folder's lessons were not uploaded and the cloud copy is untouched; the sign-in is still there.
  expect(backend.rows('lessons').map((row) => row.id)).toEqual(['cloud-lesson']);
  expect(await page.evaluate(() => Object.keys(localStorage).some((name) => name.startsWith('sb-')))).toBe(true);

  // After a reload this browser still starts from the cloud copy, and the conflict does not return.
  await page.reload();
  await page.locator('.top-bar').waitFor();
  await page.waitForTimeout(1500);
  await expect(page.locator('.sync-conflict-dialog')).toHaveCount(0);
  await goTo(page, 'Lessons');
  await expect(page.locator('.page-panel--active')).toContainText('Cloud lesson');
  await expect(page.locator('.page-panel--active')).not.toContainText('Local one');
});

test('K-02 large revision change: ignore this device from the two-area dialog', async ({ page, backend }, testInfo) => {
  const hash = (input: string) => { let h = 0; for (let i = 0; i < input.length; i += 1) { h = (h << 5) - h + input.charCodeAt(i); h |= 0; } return (h >>> 0).toString(16).padStart(8, '0'); };
  const workspaceKey = `workspace-${hash('default-workspace')}`;
  backend.db.workspaces.push({ user_id: ANN.id, key: workspaceKey, name: 'Default workspace' });
  for (let n = 0; n < 12; n += 1) {
    backend.db.revision_records.push({
      user_id: ANN.id, workspace_key: workspaceKey, hash: `h${n}`, last_time: '2026-12-01T00:00:00Z',
      data: { question_name: `Question ${n}`, options: ['A', 'B'], correct_answer: 'A', quiz_title: 'Cloud quiz', proficiency: '1', next_revision_time: '2026-12-20T00:00:00Z' },
    });
  }
  await page.goto('/');
  const dialog = page.locator('.split-review-dialog');
  await expect(dialog).toContainText('Large revision change');
  await shot(page, 'guard-1', testInfo.project.name);
  await dialog.getByRole('button', { name: 'Ignore this device…' }).click();
  await expect(dialog).toContainText("Ignore this device's data?");
  await shot(page, 'guard-2-confirm', testInfo.project.name);
  await dialog.getByRole('button', { name: 'Ignore this device', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(1500);
  // The cloud rows are untouched, the pending sync did not run, and the question does not come back.
  expect(backend.rows('revision_records')).toHaveLength(12);
  await expect(page.locator('.split-review-dialog')).toHaveCount(0);
});
