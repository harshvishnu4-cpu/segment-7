// Shared helpers for the browser tests (playwright-core driving the installed Google Chrome).
import { chromium } from 'playwright-core';

export const BASE = process.env.SEG7_URL || 'http://localhost:8717';

export async function launch({ mic = 'fake', headless = true } = {}) {
  // --mute-audio: the clips still play (the tests need that), but nothing comes out of the speakers.
  const args = ['--autoplay-policy=no-user-gesture-required', '--mute-audio'];
  if (mic === 'fake') args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream');
  const browser = await chromium.launch({ channel: 'chrome', headless, args });
  return browser;
}

/**
 * Opens a page and records console errors, page errors and every network request.
 * The speech check is answered here, never by the server: off by default, or by `cloud(route)`,
 * a stand-in for the speech service. So these tests never send audio anywhere, whatever key
 * the server under test has.
 * The testing menu (dev-menu/) is left out unless `devMenu` is true: its script is answered with
 * an empty file, so every other test sees the app as a learner would, and as it is once that
 * folder has been deleted.
 */
export async function open(browser, path, { viewport = { width: 1440, height: 810 }, permissions, cloud = null, devMenu = false } = {}) {
  const context = await browser.newContext({ viewport, ...(permissions ? { permissions } : {}) });
  if (!devMenu) await context.route('**/dev-menu/**', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await context.route('**/api/speech-status', (route) => route.fulfill({ json: { cloud: !!cloud } }));
  await context.route('**/api/speech-check', (route) => (cloud ? cloud(route) : route.abort()));
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method() }));
  await page.goto(BASE + path);
  return { context, page, errors, requests };
}

export const results = [];
export async function step(name, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return; // ONLY=7.4 runs just the steps whose name has "7.4"
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`  ✓ ${name} (${Date.now() - t} ms)`); }
  catch (e) { results.push({ name, ok: false, error: String(e.message || e).split('\n')[0] }); console.log(`  ✗ ${name}\n      ${String(e.message || e).split('\n').slice(0, 4).join('\n      ')}`); if (process.env.DEBUG) console.log(e.stack); }
}
export function expect(cond, msg) { if (!cond) throw new Error(msg); }
