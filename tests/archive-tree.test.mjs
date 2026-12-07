import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const T = (id, iso) => ({ id, title: 'Task ' + id, done: true, archived: true, priority: 'medium', due: '', tags: ['#work'], subtasks: [], created: new Date(iso).getTime(), updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], courses: [], meetings: [],
  tasks: [T('a', '2026-12-02T10:00'), T('b', '2026-11-18T10:00'), T('c', '2026-10-06T10:00'),   // 2026 Q4: 3 tasks, 3 weeks
          T('d', '2026-08-12T10:00'), T('e', '2026-08-13T10:00'),                              // 2026 Q3: 2 tasks, 1 week
          T('f', '2026-02-03T10:00'),                                                          // 2026 Q1
          T('g', '2025-12-30T10:00'), T('h', '2025-05-05T10:00'),                              // 2025 Q4 (week of 29 Dec), Q2
          { id: 'live', title: 'Live task', done: false, priority: 'high', due: '', tags: [], subtasks: [], created: 1, updated: 1 }],
  ui: { view: 'tasks' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', timezoneId: 'Europe/London' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.main');
await page.click('button:has-text("Archive")'); await page.waitForSelector('.archive-folder');
const lv = (level) => page.$$eval(`.lvl-${level} > .archive-folder-head`, hs => hs.map(h => `${h.querySelector('b').textContent}=${h.querySelector('.archive-folder-count').textContent}${h.getAttribute('aria-expanded') === 'true' ? '+' : ''}`));
check('year folders, newest first, with totals (only the newest open)', (await lv('year')).join() === '2026=6+,2025=2', (await lv('year')).join());
check('inside 2026: quarter folders newest first, latest open', (await lv('quarter')).join() === 'Q4 2026=3+,Q3 2026=2,Q1 2026=1', (await lv('quarter')).join());
check('inside Q4: month folders, newest first, latest open (a week of 30 Nov counts as November)', (await lv('month')).join() === 'November 2026=2+,October 2026=1', (await lv('month')).join());
check('month header says how many weeks', /2 weeks/.test(await page.textContent('.lvl-month >> nth=0')));
check('inside November: week folders, latest week open', (await lv('week')).map(x => x.split('=')[1]).join() === '1+,1', (await lv('week')).join());
check('quarter header names its months', /Oct – Dec/.test(await page.textContent('.lvl-quarter >> nth=0')));
await page.click('.lvl-year > .archive-folder-head:has-text("2025")');
check('open 2025: its quarters appear (Q4 2025 holds the week of 29 Dec)', (await lv('quarter')).some(x => x.startsWith('Q4 2025=1')) && (await lv('quarter')).some(x => x.startsWith('Q2 2025=1')), (await lv('quarter')).join());
await page.click('.lvl-quarter > .archive-folder-head:has-text("Q3 2026")');
await page.click('.lvl-month > .archive-folder-head:has-text("August 2026")');
check('open Q3 2026 › August: one week holding both August tasks', (await lv('week')).some(x => /=2/.test(x)));
await page.click('button:has-text("Open all folders")');
check('Open all opens every level', (await page.$$eval('.archive-folder-head', hs => hs.every(h => h.getAttribute('aria-expanded') === 'true'))) && (await page.$$('.archive-row')).length === 8);
await page.click('button:has-text("Collapse all folders")');
check('Collapse all closes every level (only years left showing)', (await page.$$('.archive-folder-head')).length === 2);
await page.reload(); await page.waitForSelector('.main'); await page.click('button:has-text("Archive")'); await page.waitForSelector('.archive-folder');
check('state remembered after reload', (await page.$$('.archive-folder-head')).length === 2);
// archiving opens its year, quarter and week
await page.click('.task-row:has-text("Live task") button[title*="rchive"]');
await page.waitForTimeout(300);
check('archiving a task opens its year, quarter, month and week to show it', !!(await page.$('.lvl-week.open .archive-row:has-text("Live task")')));
check('no page errors', !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.main'); await pg.click('button:has-text("Archive")'); await pg.waitForSelector('.archive-folder');
  await pg.click('button:has-text("Open all folders")');
  const r = await pg.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth, rowW: Math.min(...[...document.querySelectorAll('.archive-row-title')].map(e => e.getBoundingClientRect().width)), over: [...document.querySelectorAll('.archive-folder *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }));
  const pad = await pg.$eval('.archive-row', e => parseFloat(getComputedStyle(e).paddingLeft));
  check('archived task text sits clear of the card stripe', pad >= 20, String(pad));
  check('phone: four levels deep, task titles still readable, nothing off-screen', r.sw <= r.w && r.over === 0 && r.rowW >= 150, JSON.stringify(r));
  await pg.locator('.lvl-year').first().scrollIntoViewIfNeeded();
  await pg.screenshot({ path: OUTDIR + '/archive-tree-phone.png' });
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
