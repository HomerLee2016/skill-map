// Phone bottom bar, Me page (avatar, display name, theme, sync, Admin) and the desktop Me button + Sync icon.
// Supabase is a tiny in-memory fake: one user_profiles table, everything else empty, the user is an admin.
//
// Usage: VITE_SUPABASE_URL=http://fake.supabase.test VITE_SUPABASE_ANON_KEY=anon npx vite --host 127.0.0.1 --port 4173
//        npx tsx regression/mobile-nav.e2e.ts [baseUrl] [screenshotDir]
import { chromium, devices, type BrowserContext, type Page } from 'playwright';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BASE_URL = process.argv[2] || 'http://127.0.0.1:4173/';
const SHOTS = process.argv[3] || '';
const API = 'http://fake.supabase.test';
const USER = { id: '11111111-1111-1111-1111-111111111111', email: 'homer@example.com' };

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures += 1;
}

type Row = Record<string, unknown>;
let profiles: Row[] = [];
let syncCalls = 0;

async function install(context: BrowserContext) {
  await context.route(`${API}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/rest/v1/rpc/is_app_admin') return route.fulfill({ status: 200, headers, body: 'true' });
    if (url.pathname === '/rest/v1/workspaces') syncCalls += request.method() === 'GET' ? 1 : 0;
    if (url.pathname === '/rest/v1/user_profiles') {
      if (request.method() === 'GET') {
        const object = request.headers().accept?.includes('vnd.pgrst.object');
        return object
          ? profiles.length === 1
            ? route.fulfill({ status: 200, headers, body: JSON.stringify(profiles[0]) })
            : route.fulfill({ status: 406, headers, body: JSON.stringify({ code: 'PGRST116', message: 'no rows', details: '', hint: '' }) })
          : route.fulfill({ status: 200, headers, body: JSON.stringify(profiles) });
      }
      if (request.method() === 'POST') {
        const body = JSON.parse(request.postData() || '{}') as Row;
        profiles = [{ ...(profiles[0] ?? {}), ...body }];
        return route.fulfill({ status: 201, headers, body: '[]' });
      }
    }
    if (request.method() === 'GET') {
      return request.headers().accept?.includes('vnd.pgrst.object')
        ? route.fulfill({ status: 406, headers, body: JSON.stringify({ code: 'PGRST116', message: 'no rows', details: '', hint: '' }) })
        : route.fulfill({ status: 200, headers, body: '[]' });
    }
    return route.fulfill({ status: 201, headers, body: '[]' });
  });
  const session = {
    access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 360000,
    expires_at: Math.floor(Date.now() / 1000) + 360000,
    user: { id: USER.id, email: USER.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { full_name: 'Homer Google' }, created_at: '2026-01-01T00:00:00Z' },
  };
  await context.addInitScript((value) => localStorage.setItem('sb-fake-auth-token', value), JSON.stringify(session));
}

const shot = async (page: Page, file: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${file}.png` }); };

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((value) => localStorage.setItem('skill-map-theme', value), theme);
}

async function run() {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const dir = mkdtempSync(path.join(tmpdir(), 'mobile-nav-'));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

  for (const theme of ['light', 'dark'] as const) {
    // ------------------------------------------------------------------ phone
    const phoneContext = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 2 });
    await install(phoneContext);
    profiles = [];
    const phone = await phoneContext.newPage();
    await setTheme(phone, theme);
    await phone.goto(BASE_URL);
    await phone.waitForSelector('.mobile-nav');
    await phone.waitForTimeout(1500);
    const tag = `phone-${theme}`;
    await shot(phone, `${tag}-1-roadmap`);

    check(`${tag}: bottom bar has 5 labelled tabs`, (await phone.locator('.mobile-nav-tab').allInnerTexts()).join(',') === 'Roadmap,Study,Revision,Share,Me', (await phone.locator('.mobile-nav-tab').allInnerTexts()).join(','));
    check(`${tag}: no hamburger on a phone`, !(await phone.locator('.top-bar-hamburger').isVisible()));
    check(`${tag}: top bar shows brand, workspace and one Sync icon`, (await phone.locator('.top-bar-sync').count()) === 1 && !(await phone.locator('.top-bar-me').isVisible()));
    const tabHeights = await phone.locator('.mobile-nav-tab').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    check(`${tag}: tabs are at least 44 px tall`, tabHeights.every((h) => h >= 44), tabHeights.join(','));
    check(`${tag}: Roadmap is the active tab`, (await phone.locator('.mobile-nav-tab--active').innerText()) === 'Roadmap');

    await phone.locator('.mobile-nav-tab', { hasText: 'Study' }).click();
    await phone.waitForTimeout(500);
    check(`${tag}: Study opens Lessons with a Lessons | Tests switch`, await phone.locator('.study-switch').isVisible() && (await phone.locator('.study-switch-btn--active').innerText()) === 'Lessons');
    await shot(phone, `${tag}-2-study-lessons`);
    await phone.locator('.study-switch-btn', { hasText: 'Tests' }).click();
    await phone.waitForTimeout(400);
    check(`${tag}: switch goes to Tests and Study stays active`, (await phone.locator('.study-switch-btn--active').innerText()) === 'Tests' && (await phone.locator('.mobile-nav-tab--active').innerText()) === 'Study');
    await phone.locator('.mobile-nav-tab', { hasText: 'Revision' }).click();
    await phone.waitForTimeout(300);
    check(`${tag}: the switch is hidden outside Study`, !(await phone.locator('.study-switch').isVisible()));
    await phone.locator('.mobile-nav-tab', { hasText: 'Study' }).click();
    await phone.waitForTimeout(300);
    check(`${tag}: Study reopens the last one used (Tests)`, (await phone.locator('.study-switch-btn--active').innerText()) === 'Tests');
    await phone.locator('.mobile-nav-tab', { hasText: 'Share' }).click();
    await phone.waitForTimeout(400);
    await shot(phone, `${tag}-3-share`);

    // Me tab
    await phone.locator('.mobile-nav-tab', { hasText: 'Me' }).click();
    await phone.waitForSelector('.me-page .me-name');
    await shot(phone, `${tag}-4-me`);
    check(`${tag}: Me shows the Google name until a display name is set`, (await phone.locator('.me-name').innerText()) === 'Homer Google');
    check(`${tag}: Me shows Admin for an admin`, await phone.locator('.me-row--button', { hasText: 'Admin' }).isVisible());
    // Wide content must not scroll the page sideways.
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    check(`${tag}: Me does not scroll sideways`, !overflow);

    await phone.locator('.me-avatar-choice[aria-label="Avatar 🦊"]').click();
    await phone.waitForTimeout(500);
    check(`${tag}: picking an avatar saves it`, profiles[0]?.avatar === 'emoji:🦊', JSON.stringify(profiles[0]));
    check(`${tag}: the Me tab shows the avatar`, (await phone.locator('.mobile-nav-tab', { hasText: 'Me' }).locator('.avatar').innerText()).includes('🦊'));

    await phone.locator('input[aria-label="Display name"]').fill('Homer L');
    await shot(phone, `${tag}-5-name-dirty`);
    await phone.locator('.me-name-row .toolbar-btn--primary', { hasText: 'Save' }).click();
    await phone.waitForTimeout(500);
    check(`${tag}: display name is saved and shown`, profiles[0]?.display_name === 'Homer L' && (await phone.locator('.me-name').innerText()) === 'Homer L');
    check(`${tag}: Save disappears once saved`, (await phone.locator('.me-name-row .toolbar-btn').count()) === 0);

    // upload a big picture: opens the crop dialog; Save stores a 256x256 JPEG
    const big = await phone.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 2000; canvas.height = 1000;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#2563eb'; ctx.fillRect(0, 0, 2000, 1000);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(1000, 500, 400, 0, 7); ctx.fill();
      return canvas.toDataURL('image/png').split(',')[1];
    });
    const file = path.join(dir, 'big.png');
    writeFileSync(file, Buffer.from(big, 'base64'));
    await phone.locator('.me-avatars input[type=file]').setInputFiles(file);
    await phone.getByRole('button', { name: 'Save picture' }).click();
    await phone.waitForTimeout(1200);
    const stored = String(profiles[0]?.avatar ?? '');
    check(`${tag}: an uploaded picture is stored as a JPEG data URL`, stored.startsWith('data:image/jpeg;base64,'), stored.slice(0, 30));
    const size = await phone.evaluate((src) => new Promise<[number, number]>((resolve) => { const img = new Image(); img.onload = () => resolve([img.width, img.height]); img.src = src; }), stored);
    check(`${tag}: the stored picture is 256x256`, size[0] === 256 && size[1] === 256, size.join('x'));
    await shot(phone, `${tag}-6-uploaded`);

    // theme radio cards
    const themeToClick = theme === 'light' ? 'Dark' : 'Light';
    await phone.locator('.me-theme', { hasText: 'Device' }).click();
    check(`${tag}: Device theme card is selected`, (await phone.locator('.me-theme--selected').innerText()).trim() === 'Device');
    await phone.locator('.me-theme', { hasText: themeToClick }).click();
    await phone.waitForTimeout(300);
    const dark = await phone.evaluate(() => document.documentElement.classList.contains('app-shell-dark'));
    check(`${tag}: picking ${themeToClick} switches the app theme`, dark === (themeToClick === 'Dark'));
    check(`${tag}: the theme choice is remembered`, (await phone.evaluate(() => localStorage.getItem('skill-map-theme'))) === themeToClick.toLowerCase());
    await shot(phone, `${tag}-7-theme-switched`);

    // sync toggle
    const toggle = phone.locator('.me-row', { hasText: 'Auto sync' }).locator('input');
    await toggle.evaluate((el: HTMLInputElement) => el.click());
    check(`${tag}: auto sync toggle works`, (await phone.evaluate(() => localStorage.getItem('skill-map-auto-sync'))) === 'off');

    // Sync icon + Admin entry
    await phone.locator('button[aria-label="Sync now"]').click();
    await phone.waitForTimeout(1500);
    check(`${tag}: the top Sync icon runs a sync`, syncCalls > 0);
    await phone.locator('.me-row--button', { hasText: 'Admin' }).click();
    await phone.waitForTimeout(500);
    check(`${tag}: Admin opens from Me and Me stays the active tab`, (await phone.locator('.mobile-nav-tab--active').innerText()) === 'Me' && (await phone.locator('.sharing-title', { hasText: 'Admin' }).isVisible()));
    await shot(phone, `${tag}-8-admin`);
    await phoneContext.close();

    // ------------------------------------------------------------------ desktop
    const pcContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    await install(pcContext);
    profiles = [{ user_id: USER.id, display_name: 'Homer L', avatar: 'emoji:🦊' }];
    const pc = await pcContext.newPage();
    await setTheme(pc, theme);
    await pc.goto(BASE_URL);
    await pc.waitForSelector('.top-bar-me');
    await pc.waitForTimeout(1500);
    const pcTag = `desktop-${theme}`;
    await shot(pc, `${pcTag}-1-roadmap`);
    check(`${pcTag}: no bottom bar on desktop`, !(await pc.locator('.mobile-nav').isVisible()));
    check(`${pcTag}: page links stay in the top bar`, (await pc.locator('button.top-bar-link').allInnerTexts()).join(',') === 'Roadmap,Lessons,Tests,Revision,Sharing hub,Admin');
    check(`${pcTag}: Sync icon and Me button are in the top bar`, await pc.locator('.top-bar-sync').isVisible() && await pc.locator('.top-bar-me').isVisible());
    check(`${pcTag}: the Me button shows the avatar`, (await pc.locator('.top-bar-me .avatar').innerText()).includes('🦊'));
    check(`${pcTag}: the dark mode toggle is still there`, await pc.locator('.top-bar-theme').isVisible());
    await pc.locator('.top-bar-me').click();
    await pc.waitForSelector('.me-page .me-name');
    check(`${pcTag}: Me button opens the Me page (no dropdown)`, (await pc.locator('.me-name').innerText()) === 'Homer L' && (await pc.locator('.top-bar-user-menu').count()) === 0);
    await shot(pc, `${pcTag}-2-me`);
    await pc.locator('.top-bar-theme').click();
    await pc.waitForTimeout(300);
    check(`${pcTag}: the top bar toggle and the Me cards stay in step`, (await pc.locator('.me-theme--selected').innerText()).trim() === (theme === 'light' ? 'Dark' : 'Light'));
    await pc.locator('button[aria-label="Sync now"]').click();
    await pc.waitForTimeout(1200);
    check(`${pcTag}: the Sync icon works on desktop`, syncCalls > 0);
    await pcContext.close();
  }

  // narrow desktop (tablet): the hamburger comes back for page links
  const tabletContext = await browser.newContext({ viewport: { width: 820, height: 800 }, deviceScaleFactor: 2 });
  await install(tabletContext);
  profiles = [];
  const tablet = await tabletContext.newPage();
  await tablet.goto(BASE_URL);
  await tablet.waitForSelector('.top-bar-me');
  await tablet.waitForTimeout(1200);
  check('tablet 820px: hamburger shown, no bottom bar', await tablet.locator('.top-bar-hamburger').isVisible() && !(await tablet.locator('.mobile-nav').isVisible()));
  await tablet.locator('.top-bar-hamburger').click();
  await shot(tablet, 'tablet-1-hamburger-open');
  check('tablet 820px: the hamburger lists the page links and the theme toggle', (await tablet.locator('.top-bar-menu--open button.top-bar-link').count()) >= 5 && await tablet.locator('.top-bar-menu--open .top-bar-theme').isVisible());
  check('tablet 820px: Sync and Me stay visible in the bar', await tablet.locator('.top-bar-sync').isVisible() && await tablet.locator('.top-bar-me').isVisible());
  await tabletContext.close();

  await browser.close();
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

run().catch((error) => { console.error(error); process.exit(1); });
