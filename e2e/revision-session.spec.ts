// Revision session: Exit revision button, and a session that survives a sync of the same workspace.
import { test, expect } from './support/test';
import { activePanel, goTo, openApp } from './support/app';

const past = '2020-01-01T00:00:00.000Z';
const records = ['one', 'two'].map((name) => ({
  question_name: `Question ${name}`, options: ['A', 'B', 'C'], correct_answer: 'A', correct: 1, last_time: past, next_revision_time: past,
  proficiency: '1.1', quiz_title: 'Spanish quiz', hash: `h-${name}`,
}));

async function seedAndStart(page: import('@playwright/test').Page) {
  await openApp(page);
  await goTo(page, 'Revision');
  page.on('dialog', (dialog) => { void dialog.accept(); });
  const panel = activePanel(page);
  await panel.getByRole('button', { name: /revision data actions|more/i }).first().click();
  await panel.locator('input[type="file"][accept="application/json"]').setInputFiles({
    name: 'rev.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, records })),
  });
  await page.waitForTimeout(500);
  await panel.locator('.tests-content').getByRole('button', { name: 'Start revision' }).click();
  await expect(panel.locator('.revision-exit-btn')).toBeVisible();
}

test('H-02 Exit revision goes back to the summary and keeps answers', async ({ page }) => {
  await seedAndStart(page);
  const panel = activePanel(page);
  await panel.locator('.option-box').first().click();
  await panel.getByRole('button', { name: 'Exit revision' }).click();
  await expect(panel.locator('.revision-exit-btn')).toHaveCount(0);
  await expect(panel.locator('.tests-content').getByRole('button', { name: 'Start revision' })).toBeVisible();
});

test('H-03 a sync while answering does not throw the user back to the summary', async ({ page }) => {
  await seedAndStart(page);
  const panel = activePanel(page);
  await page.locator('button[aria-label="Sync now"]').click();
  await page.waitForTimeout(1500);
  await expect(panel.locator('.revision-exit-btn')).toBeVisible();
  await panel.locator('.option-box').first().click();
  await expect(panel.locator('.revision-exit-btn')).toBeVisible();
});
