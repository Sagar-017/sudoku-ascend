// Checks the installable web app: manifest, icons, deep links, offline play.
//   BASE=http://localhost:8098/sudoku-ascend node tests/e2e/pwa.mjs
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const BASE = process.env.BASE || 'http://localhost:8098/sudoku-ascend';
const log = (...a) => console.log('•', ...a);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const v = (t) => page.getByText(t).filter({ visible: true }).first();

await page.goto(BASE + '/');
await v('Welcome to Ascend').waitFor();
const m = await page.evaluate(async () => {
  const href = document.querySelector('link[rel=manifest]').href;
  const j = await (await fetch(href)).json();
  const icons = await Promise.all(j.icons.map(async (i) => (await fetch(new URL(i.src, href))).status));
  const apple = await fetch(document.querySelector('link[rel=apple-touch-icon]').href).then((r) => r.status);
  return { name: j.name, display: j.display, start: j.start_url, icons, apple, capable: !!document.querySelector('meta[name=apple-mobile-web-app-capable]') };
});
if (m.display !== 'standalone' || m.icons.some((s) => s !== 200) || m.apple !== 200 || !m.capable) throw new Error('manifest/icons: ' + JSON.stringify(m));
log('manifest + icons ok', JSON.stringify(m));

await page.getByRole('button', { name: 'Start playing' }).filter({ visible: true }).click();
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); // now controlled by the service worker
await page.waitForFunction(() => !!navigator.serviceWorker.controller);
log('service worker active');

// deep link straight to a screen (static hosts answer with 404.html)
await page.goto(BASE + '/stats');
await v('How points work').waitFor();
log('deep link ok');

// start a puzzle, then go offline and reload
await page.goto(BASE + '/');
await page.getByRole('button', { name: /Play Calm/ }).filter({ visible: true }).click();
await v('Calm · 1/10').waitFor();
await page.getByLabel(/, empty$/).filter({ visible: true }).first().click();
await page.keyboard.press('5');
await page.waitForTimeout(2200);
await ctx.setOffline(true);
await page.reload();
await v('Paused at').waitFor();
await v('Tap to resume').click();
await page.getByLabel('Hint', { exact: true }).filter({ visible: true }).click();
await v('Hint 1 of 3').waitFor();
await page.goto(BASE + '/settings').catch(() => {});
await v('Appearance').waitFor();
log('offline play + saved progress ok');
await ctx.setOffline(false);
console.log('Errors:', errors.length ? errors : 'none');
await browser.close();
