import { test as base, expect, type Page } from '@playwright/test';
import { ANN, FakeBackend, type TestUser } from './fakeBackend';

interface Options {
  /** Who is signed in. null = signed out. */
  user: TestUser | null;
  /** Whether that user is in app_admins. */
  admin: boolean;
  /** Stored theme before the app starts; defaults to the project's theme (light or dark). */
  storedTheme: string | null | undefined;
  /** True = the first-time tutorial has NOT been done yet, so it starts. Default false: it is marked done so it never covers other tests. */
  tutorial: boolean;
}

interface Fixtures {
  backend: FakeBackend;
  /** Console errors and uncaught exceptions seen on the page (the fake backend's own 4xx/5xx noise is ignored). */
  pageErrors: string[];
  isPhone: boolean;
}

export const test = base.extend<Options & Fixtures>({
  user: [ANN, { option: true }],
  admin: [false, { option: true }],
  storedTheme: [undefined, { option: true }],
  tutorial: [false, { option: true }],
  backend: async ({ admin, user }, use) => {
    const backend = new FakeBackend();
    if (admin && user) backend.admins.add(user.id);
    await use(backend);
  },
  isPhone: async ({ viewport }, use) => { await use((viewport?.width ?? 1280) <= 768); },
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      // "Failed to load resource" lines come from the fake backend's deliberate 4xx/5xx answers.
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(`console: ${message.text()}`);
    });
    await use(errors);
  },
  page: async ({ page, context, backend, user, storedTheme, tutorial }, use, testInfo) => {
    await backend.install(context, user);
    if (!tutorial) {
      await context.addInitScript((userId) => {
        localStorage.setItem('skill-map.tutorial-done', '1');
        if (userId) localStorage.setItem(`skill-map.tutorial-done.${userId}`, '1');
      }, user?.id ?? null);
    }
    const theme = storedTheme === undefined ? (testInfo.project.metadata.theme as string) : storedTheme;
    if (theme) await context.addInitScript((value) => {
      // Seed once per tab, so a reload keeps whatever the app saved.
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('skill-map-theme', value);
    }, theme);
    await use(page);
  },
});

export { expect };
export type { Page };
