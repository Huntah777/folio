import fs from 'node:fs'; import { execSync, spawn } from 'node:child_process';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
import path from 'node:path';
const SITE = path.join(OUTDIR, 'site');
const FILES = 'index.html app.js app.css vendor.js boot.js sw.js manifest.json folio-icon.svg icons vendor fonts _headers scripts';
/* A "deploy": copy the current build into a temp site, mark it with a version
   (window.__ver), and re-stamp it the way `npm run build` does. */
const deploy = (_src, v) => {
  fs.rmSync(SITE, { recursive: true, force: true }); fs.mkdirSync(SITE, { recursive: true });
  execSync(`cp -r ${FILES} "${SITE}/"`, { cwd: ROOT });
  fs.appendFileSync(`${SITE}/app.js`, `\n;window.__ver=${JSON.stringify(v)};`);
  execSync(`node scripts/stamp.mjs`, { cwd: SITE });
};
const srv = spawn(process.execPath, [path.join(ROOT, 'tests/lib/cfserver.mjs'), SITE, '8799'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 500));
const b = await chromium.launch();
async function open() {
  const ctx = await b.newContext();
  await ctx.addInitScript(() => { localStorage.setItem('folio_theme_cafe_intro', '1'); localStorage.setItem('folio_admin_tab', 'data'); });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:8799/'); await page.waitForSelector('.main', { timeout: 30000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForSelector('.main');
  return { ctx, page, errors };
}
const ver = p => p.evaluate(() => window.__ver);
async function reopenUntil(page, want, max = 4) {
  for (let i = 1; i <= max; i++) { await page.goto('http://127.0.0.1:8799/'); await page.waitForSelector('.main'); await page.waitForTimeout(1200); if (await ver(page) === want) return i; }
  return null;
}
async function clickClear(page) {
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1') || '{}'); s.ui = { ...(s.ui || {}), view: 'admin' }; localStorage.setItem('folio_v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('.main');
  await page.click('button:has-text("Clear PWA cache")');
  const nav = page.waitForNavigation({ timeout: 15000 }).catch(() => null);
  await page.click('button:has-text("Confirm")');
  await nav; await page.waitForSelector('.main', { timeout: 30000 });
}

console.log('--- a deploy reaches an installed copy');
{ deploy('new', 'B'); const { ctx, page, errors } = await open(); check('running B', await ver(page) === 'B');
  check('scripts are build-stamped', await page.evaluate(() => /\/app\.js\?v=[0-9a-f]{10}$/.test(document.querySelector('script[src*="/app.js"]').getAttribute('src'))));
  deploy('new', 'C');
  const n = await reopenUntil(page, 'C'); check('next deploy shows on the very next open', n === 1, String(n));
  // app left open (iPhone resumes rather than reloads): coming back to the front checks for updates
  deploy('new', 'D');
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));   // what boot.js does on visibilitychange
  await page.waitForSelector('.update-banner', { timeout: 15000 }).catch(() => {});
  check('"new version ready" banner appears while the app is open', !!(await page.$('.update-banner')));
  check('…and the open app is still the old one until you choose', await ver(page) === 'C');
  await page.click('.update-banner button:has-text("Reload")'); await page.waitForSelector('.main'); await page.waitForTimeout(500);
  check('Reload in the banner loads the new version', await ver(page) === 'D');
  check('address bar tidied after reload', !/refresh=/.test(page.url()), page.url());
  check('no banner on a fresh load', !(await page.$('.update-banner')));
  deploy('new', 'E');
  await clickClear(page);
  check('Clear PWA cache & reload loads the latest deploy', await ver(page) === 'E');
  /* a desktop window that stays on screen never changes visibility: clicking
     back into it checks for a new deploy too */
  await page.reload(); await page.waitForSelector('.main');   /* installed again, as on a real device */
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  deploy('new', 'G');
  await page.waitForTimeout(5500);   /* checks are at most every 5s */
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForSelector('.update-banner', { timeout: 15000 }).catch(() => {});
  check('focusing the window finds a new deploy (banner)', !!(await page.$('.update-banner')));
  await page.click('.update-banner button:has-text("Reload")'); await page.waitForSelector('.main'); await page.waitForTimeout(500);
  check('…and Reload loads it', await ver(page) === 'G');
  check('Admin shows the version it\'s running', await page.evaluate(() => (document.querySelector('script[src*="app.js?v="]').getAttribute('src').split('v=')[1] || '').length === 10));
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close(); }

console.log('--- offline still works');
{ deploy('new', 'F'); const { ctx, page } = await open(); await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('.main', { timeout: 15000 }).catch(() => {});
  check('opens offline from the cached copy', await ver(page).catch(() => null) === 'F'); await ctx.close(); }

await b.close(); srv.kill();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
