import { defineConfig, devices } from '@playwright/test';

// UI regression suite: every screen, dialog and state described in docs/UI-UX.md, against the built app and a
// fake Supabase (see e2e/support/fakeBackend.ts). Cases carry a tag in their title:
//   @desktop  desktop projects only    @phone  phone projects only    @tablet  the 820 px project only
// Untagged cases run on all four of desktop/phone x light/dark.
const PORT = 4173;
const FAKE_API = 'http://fake.supabase.test';
// Local runs in the cloud sandbox use a pre-installed Chromium; CI downloads its own.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const launchOptions = { executablePath };

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions };
const phone = { ...devices['Pixel 7'], launchOptions };

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  outputDir: 'e2e-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 8_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled' } },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-light', use: { ...desktop, colorScheme: 'light' }, metadata: { theme: 'light' }, grepInvert: /@phone|@tablet/ },
    { name: 'desktop-dark', use: { ...desktop, colorScheme: 'dark' }, metadata: { theme: 'dark' }, grepInvert: /@phone|@tablet/ },
    { name: 'phone-light', use: { ...phone, colorScheme: 'light' }, metadata: { theme: 'light' }, grepInvert: /@desktop|@tablet/ },
    { name: 'phone-dark', use: { ...phone, colorScheme: 'dark' }, metadata: { theme: 'dark' }, grepInvert: /@desktop|@tablet/ },
    { name: 'tablet-820', use: { ...desktop, viewport: { width: 820, height: 800 }, colorScheme: 'dark' }, metadata: { theme: 'dark' }, grep: /@tablet/ },
  ],
  // The production build with the fake backend's address baked in, served as CI would serve it.
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_SUPABASE_URL: FAKE_API, VITE_SUPABASE_ANON_KEY: 'anon' },
  },
});
