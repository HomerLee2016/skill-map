// L. App icon: favicon, home-screen icon and web manifest
import { test, expect } from './support/test';

test('L-01 head links the favicon, apple-touch-icon and manifest, and each file is served', async ({ page, request, baseURL }) => {
  await page.goto('/');
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((el) => el.getAttribute('href')!));
  expect(hrefs).toEqual(expect.arrayContaining(['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'manifest.webmanifest'].map((name) => expect.stringMatching(new RegExp(`^(\./|/)${name.replace('.', '\\.')}$`)))));
  for (const href of hrefs) {
    const response = await request.get(new URL(href, baseURL).toString());
    expect(response.status(), href).toBe(200);
  }
});

test('L-02 manifest names the app and lists 192 and 512 px icons that exist', async ({ request, baseURL }) => {
  const manifest = await (await request.get(new URL('/manifest.webmanifest', baseURL).toString())).json();
  expect(manifest.name).toBe('Skill Map');
  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons) expect((await request.get(new URL(icon.src, baseURL).toString())).status(), icon.src).toBe(200);
});
