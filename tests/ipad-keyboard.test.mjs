/* iPad/iPhone keyboard: Folio is pinned to the screen (not sized in dvh, which
   iOS can leave shrunk after an app switch mid-typing), the page itself can't
   be left scrolled, the keyboard is closed when Folio goes to the background
   (the text stays), and any leftover shift is snapped back on return. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'journal' } };
const b = await chromium.launch();
for (const [name, vp] of [['iPad', { width: 1180, height: 820 }], ['iPhone', { width: 402, height: 874 }]]) {
  const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE); await page.waitForSelector('.main');
  console.log(`--- ${name}`);
  const fills = () => page.evaluate(() => { const r = document.getElementById('app').getBoundingClientRect(); return Math.abs(r.top) < 1 && Math.abs(r.height - innerHeight) < 1 && Math.abs(r.width - innerWidth) < 1; });
  check('the app fills the screen', await fills());
  check('pinned to the screen, not sized by viewport units', await page.evaluate(() => getComputedStyle(document.getElementById('app')).position === 'fixed'));
  /* the keyboard comes up (the viewport shrinks) and goes away again */
  await page.setViewportSize({ width: vp.width, height: Math.round(vp.height * 0.55) });
  await page.setViewportSize(vp);
  await page.waitForTimeout(150);
  check('back to full size after the viewport shrinks and grows', await fills());
  check('the page itself doesn\'t scroll', await page.evaluate(() => { window.scrollTo(0, 400); return window.scrollY === 0; }));
  /* type, then switch to another app */
  const box = page.locator('textarea').first();
  await box.click(); await box.fill('Half a thought');
  check('typing in the journal', await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'));
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  check('going to another app closes the keyboard', await page.evaluate(() => document.activeElement?.tagName !== 'TEXTAREA'));
  check('…and keeps what you typed', (await box.inputValue()) === 'Half a thought');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.documentElement.scrollTop = 0; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(450);
  check('coming back: the app fills the screen, unshifted', await fills() && await page.evaluate(() => window.scrollY === 0));
  await box.click();
  check('tap the box again to carry on typing', await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'));
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
