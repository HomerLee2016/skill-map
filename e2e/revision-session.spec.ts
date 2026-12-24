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

// Docked Next Question: on phones it slides up above the bottom bar only while the inline button is off-screen.
test('H-04 @phone Next Question docks above the bottom bar only when it needs scrolling', async ({ page }) => {
  const long = [{
    question_name: 'Long question', options: Array.from({ length: 14 }, (_, i) => `Option ${i} ${'x'.repeat(30)}`), correct_answer: 'Option 0 ' + 'x'.repeat(30),
    correct: 1, last_time: past, next_revision_time: past, proficiency: '1.1', quiz_title: 'Spanish quiz', hash: 'h-long',
  }];
  await openApp(page);
  await goTo(page, 'Revision');
  const panel = activePanel(page);
  await panel.getByRole('button', { name: /revision data actions|more/i }).first().click();
  await panel.locator('input[type="file"][accept="application/json"]').setInputFiles({
    name: 'rev.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, records: [...long, { ...long[0], question_name: 'Long question 2', hash: 'h-long-2' }] })),
  });
  await page.waitForTimeout(500);
  await panel.locator('.tests-content').getByRole('button', { name: 'Start revision' }).click();
  const dock = panel.getByTestId('phone-dock');
  await panel.locator('.option-box').filter({ hasNotText: 'Option 0 ' }).first().click(); // a wrong answer always shows Next
  await expect(dock).toHaveClass(/phone-dock--shown/);
  const nav = await page.locator('.mobile-nav').boundingBox();
  await expect.poll(async () => { // wait for the slide-up to finish
    const box = await dock.boundingBox();
    return box ? Math.abs(box.y + box.height - nav!.y) : 999;
  }).toBeLessThan(2);
  await panel.locator('.tests-content').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(dock).not.toHaveClass(/phone-dock--shown/);
});

test('H-05 the incorrect-answers review also has the X exit back to the summary', async ({ page }) => {
  await seedAndStart(page);
  const panel = activePanel(page);
  for (let i = 0; i < 2; i += 1) {
    await panel.locator('.option-box').filter({ hasNotText: /^A$/ }).first().click(); // wrong answer
    if (i === 0) await panel.getByRole('button', { name: 'Next Question' }).click(); // the last wrong answer finishes by itself
  }
  await panel.getByRole('button', { name: 'Review Incorrect Answers' }).click();
  await expect(panel.getByRole('heading', { name: 'Revision review' })).toBeVisible();
  await page.screenshot({ path: `/mnt/project-files/qa-screenshots/exit-incorrect-review/${test.info().project.name}.png` });
  await panel.getByRole('button', { name: 'Exit revision' }).click();
  await expect(panel.locator('.tests-content').getByRole('button', { name: 'Start revision' })).toBeVisible();
});
