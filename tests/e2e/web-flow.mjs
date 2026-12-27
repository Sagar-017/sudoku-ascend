// Browser walk-through of the main flows on the web build.
//   npx expo export --platform web && node tests/e2e/serve.mjs dist &
//   node tests/e2e/web-flow.mjs      (needs Playwright installed globally and Chrome)
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const BASE = process.env.BASE || 'http://localhost:8099';
const data = JSON.parse(readFileSync(new URL('../../src/data/puzzles.json', import.meta.url), 'utf8'));
const errors = [];
const log = (...a) => console.log('•', ...a);

function solveStr(p) {
  const g = [...p].map((c) => (c === '.' ? 0 : +c));
  const ok = (i, d) => {
    const r = Math.floor(i / 9), c = i % 9;
    for (let k = 0; k < 9; k++) {
      if (g[r * 9 + k] === d || g[k * 9 + c] === d) return false;
      const br = Math.floor(r / 3) * 3 + Math.floor(k / 3), bc = Math.floor(c / 3) * 3 + (k % 3);
      if (g[br * 9 + bc] === d) return false;
    }
    return true;
  };
  const rec = () => {
    const i = g.indexOf(0);
    if (i < 0) return true;
    for (let d = 1; d <= 9; d++) if (ok(i, d)) { g[i] = d; if (rec()) return true; }
    g[i] = 0;
    return false;
  };
  rec();
  return g;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
const shot = (n) => page.screenshot({ path: `${SHOTS}${n}.png`, fullPage: true });
const byLabel = (l) => page.getByLabel(l, { exact: true }).filter({ visible: true }).first();
const btn = (n) => page.getByRole('button', { name: n, exact: true }).filter({ visible: true }).first();
const text = (t) => page.getByText(t, { exact: false }).filter({ visible: true }).first();

await page.goto(BASE);
await text('Welcome to Ascend').waitFor();
await shot('01-onboarding');
await page.getByPlaceholder('Your name').first().fill('Sagar');
await btn('Start playing').click();
await text('Hi Sagar').waitFor();
await shot('02-home-light');
log('onboarding ok');

// locked level message
await page.getByLabel(/Focus level/).first().click();
await text('Finish all Calm puzzles').waitFor();
await page.getByRole('button', { name: 'OK', exact: true }).click();
log('locked level dialog ok');

await text('Play Calm #1').click();
await text('Calm · 1/10').waitFor();
await shot('03-game-start');

const p0 = data.sets[0][0][0];
const sol0 = solveStr(p0);
const empties = [...p0].map((c, i) => (c === '.' ? i : -1)).filter((i) => i >= 0);
const cell = (i) => page.getByLabel(new RegExp(`^Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, `)).filter({ visible: true }).first();

// wrong number -> mistakes 1, shown red
const e0 = empties[0];
await cell(e0).click();
await page.keyboard.press(String((sol0[e0] % 9) + 1));
await text('mistakes 1').waitFor();
await shot('04-mistake');
// correct number -> celebration ring
await page.keyboard.press(String(sol0[e0]));
await page.waitForTimeout(120);
await shot('04b-celebrate');
await page.keyboard.press('Backspace');
// erase then undo then erase
await byLabel('Erase').click();
await byLabel('Undo').click();
await byLabel('Erase').click();
log('mistake/erase/undo ok');

// notes
await byLabel('Notes').click();
await cell(empties[1]).click();
await page.keyboard.press('1');
await page.keyboard.press('5');
await shot('05-notes');
await byLabel('Notes on').click();

// hint
await byLabel('Hint').click();
await text('Hint 1 of 3').waitFor();
await shot('06-hint');
log('hint ok');

// pause
await byLabel('Pause').first().click();
await text('Tap to resume').waitFor();
await shot('07-paused');
await text('Tap to resume').click();
log('pause ok');

// fill the rest correctly
for (const i of empties) {
  const lbl = await cell(i).getAttribute('aria-label');
  if (lbl && !lbl.endsWith('empty') && Number(lbl.split(', ').pop()) === sol0[i]) continue;
  await cell(i).click();
  await page.keyboard.press(String(sol0[i]));
  if (await text('Solved!').isVisible().catch(() => false)) break;
}
await text('Solved!').waitFor({ timeout: 5000 });
await shot('08-solved');
log('solve by hand ok:', await text('points').textContent());

await btn('Next puzzle').click();
await text('Calm · 2/10').waitFor();
await byLabel('Solve').click();
await text('Let the app solve it?').waitFor();
await btn('Show solution').click();
await text('Solution shown').waitFor();
await shot('09-revealed');
log('solve button ok');

// reset flow on puzzle 3
await btn('Next puzzle').click();
await text('Calm · 3/10').waitFor();
await cell([...data.sets[0][0][2]].indexOf('.')).click();
await page.keyboard.press('5');
await byLabel('Reset').click();
await text('Start this puzzle again?').waitFor();
await page.getByRole('button', { name: 'Reset', exact: true }).filter({ visible: true }).last().click();
await text('mistakes 0').waitFor();
log('reset ok');

// back home -> stats -> settings
await page.goto(BASE + '/stats');
await text('How points work').waitFor();
await shot('10-stats');
await page.goto(BASE + '/settings');
await byLabel('Dark theme').click();
await page.waitForTimeout(300);
await shot('11-settings-dark');
await page.goto(BASE + '/');
await text('Hi Sagar').waitFor();
await shot('12-home-dark');
await page.goto(BASE + '/play/0/1/2');
await text('Calm · 3/10').waitFor();
await cell(empties[3] ?? 10).click();
await shot('13-game-dark');
log('dark mode ok');

// timer: pause stops it, back button and closing the page keep the exact time
{
  const timeNow = async () => (await page.getByLabel(/^Time /).filter({ visible: true }).first().getAttribute('aria-label')).slice(5);
  await page.goto(BASE + '/');
  await page.getByRole('button', { name: /Play Calm|Resume puzzle/ }).filter({ visible: true }).first().click();
  await page.waitForTimeout(3200);
  await byLabel('Pause').click();
  const t1 = await timeNow();
  await page.waitForTimeout(2500);
  if ((await timeNow()) !== t1) throw new Error('timer kept running while paused');
  await text('Tap to resume').click();
  await page.waitForTimeout(2200);
  await byLabel('Back').click();
  await text('Resume puzzle').waitFor();
  await page.waitForTimeout(2000);
  await btn('Resume puzzle').click();
  await text('Paused at').waitFor();
  const t2 = await timeNow();
  if (t2 === '0:00' || t2 < t1) throw new Error('time lost after back: ' + t2);
  await page.waitForTimeout(1500);
  if ((await timeNow()) !== t2) throw new Error('timer ran while away');
  await text('Tap to resume').click();
  await page.waitForTimeout(2200);
  const t3 = await timeNow();
  await page.reload();
  await text('Paused at').waitFor();
  const t4 = await timeNow();
  if (t4 !== t3) throw new Error(`time after closing page ${t4}, expected ${t3}`);
  log('timer pause/back/close ok', t1, t2, t3, t4);
}

// direct link to a locked puzzle is blocked
await page.goto(BASE + '/play/0/3/0');
await text('This puzzle is locked').waitFor();
log('locked route guard ok');

// simulate levels 1-4 of set 1 done, then GOD purchase + next set
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ascend.v1'));
  const games = [10, 8, 6, 5];
  games.forEach((n, li) => {
    for (let g = 0; g < n; g++) s.results[`0-${li + 1}-${g}`] = { bestTime: 200, points: 100, solved: true, revealed: false, plays: 1 };
  });
  s.themePref = 'light';
  localStorage.setItem('ascend.v1', JSON.stringify(s));
});
await page.goto(BASE + '/');
await text('₹100').waitFor();
await shot('14-home-god-locked');
await page.getByLabel(/GOD level/).first().click();
await text('Unlock GOD level · ₹100').waitFor();
await shot('15-god-purchase');
await btn('Unlock for ₹100').click();
await text('GOD LEVEL').waitFor();
await page.waitForURL(/level\/0\/5/);
await shot('16-god-level');
await page.getByLabel(/^Puzzle 1/).first().click();
await text('GOD · 1/3').waitFor();
await shot('17-god-game');
log('GOD purchase ok');

await page.goto(BASE + '/');
await btn('Travel to Misty Lake').click();
await text('Travel to Misty Lake?').waitFor();
await shot('18-next-set');
await page.getByRole('button', { name: 'Travel to Misty Lake' }).filter({ visible: true }).last().click();
await text('Misty Lake').waitFor();
await text('₹10').waitFor().catch(() => {});
await shot('19-set2');
log('next set ok');

// all cleared -> all sets visible
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ascend.v1'));
  for (let set = 0; set < 10; set++) [10, 8, 6, 5].forEach((n, li) => {
    for (let g = 0; g < n; g++) s.results[`${set}-${li + 1}-${g}`] = { bestTime: 200, points: 100, solved: true, revealed: false, plays: 1 };
  });
  s.currentSet = 9;
  localStorage.setItem('ascend.v1', JSON.stringify(s));
});
await page.goto(BASE + '/');
await text('Every realm is open').waitFor();
await page.getByLabel('Moonlit Library', { exact: true }).click();
await page.getByLabel(/Calm level/).first().click();
await page.waitForURL(/level\/3\/1/);
await shot('20-all-sets');
log('replay all sets ok');

// small phone
await page.setViewportSize({ width: 320, height: 640 });
await page.goto(BASE + '/play/3/1/0');
await text('Calm · 1/10').waitFor();
await shot('21-small-phone');

console.log('\nConsole errors:', errors.length ? errors : 'none');
await browser.close();
