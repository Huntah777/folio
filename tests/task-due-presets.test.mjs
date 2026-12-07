import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], courses: [], ui: { view: 'tasks' } };
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.main');
console.log('--- the dates (weeks Mon–Sun, work week ends Friday)');
const P = d => page.evaluate(d => Object.fromEntries(duePresets(new Date(d)).map(p => [p.label, p.key])), d);
let p = await P('2026-12-02T10:00:00');   // Wednesday
check('Wed 2 Dec: end of work week = Fri 4 Dec', p['End of work week'] === '2026-12-04');
check('Wed 2 Dec: end of this week = Sun 6 Dec', p['End of this week'] === '2026-12-06');
check('Wed 2 Dec: end of next work week = Fri 11 Dec', p['End of next work week'] === '2026-12-11');
check('Wed 2 Dec: end of next week = Sun 13 Dec', p['End of next week'] === '2026-12-13');
check('Wed 2 Dec: in 2 work weeks = Fri 18 Dec', p['In 2 work weeks'] === '2026-12-18');
check('Wed 2 Dec: end of month = 31 Dec, next month = 31 Jan', p['End of month'] === '2026-12-31' && p['End of next month'] === '2027-01-31');
check('today and tomorrow', p['Today'] === '2026-12-02' && p['Tomorrow'] === '2026-12-03');
p = await P('2026-12-05T10:00:00');   // Saturday
check('Saturday: this work week has passed, so next Friday is offered', !('End of work week' in p) && p['Tomorrow'] === '2026-12-06' && p['End of next work week'] === '2026-12-11', JSON.stringify(p));
p = await P('2026-12-04T10:00:00');   // Friday
check('Friday: "end of work week" is today, so just "Today" is shown', !('End of work week' in p) && p['Today'] === '2026-12-04');
p = await P('2026-12-07T10:00:00');   // Monday
check('Monday: end of work week = that Friday', p['End of work week'] === '2026-12-11');
p = await P('2027-01-29T10:00:00');   // Friday 29 Jan; end of this week Sun 31 = end of month
check('a date repeated by two shortcuts appears once', Object.values(p).length === new Set(Object.values(p)).size && p['End of this week'] === '2027-01-31' && !('End of month' in p), JSON.stringify(p));

console.log('--- in the Tasks page');
const exp = await page.evaluate(() => Object.fromEntries(duePresets().map(p => [p.label, p.key])));
await page.fill('input[placeholder*="task" i], input[placeholder*="Add" i] >> nth=0', 'Write report').catch(() => {});
await page.click('button.pill:has-text("Due date")');
check('picker shows the shortcuts with their dates', (await page.$$('.due-preset')).length >= 6 && /End of next work week/.test(await page.textContent('.due-presets')));
await page.click('.due-preset:has-text("End of next work week")');
check('the date button no longer says "Due date"', !(await page.$('button.pill:text-is("Due date")')));
await page.keyboard.press('Enter').catch(() => {});
await page.click('button:has-text("Add")').catch(() => {});
await page.waitForTimeout(300);
let s = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const t = s.tasks.find(x => x.title === 'Write report');
check('task added with due = end of next work week', t && t.due === exp['End of next work week'], JSON.stringify(s.tasks.map(x => [x.title, x.due])));
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.main');
  await pg.click('button.pill:has-text("Due date")');
  const ok = await pg.evaluate(() => [...document.querySelectorAll('.due-preset')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  check('phone: shortcuts fit on screen', ok);
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
