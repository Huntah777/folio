import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const DAY = 864e5;
const monday = new Date(); monday.setHours(12, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
const at = (weeksAgo, dayOff = 0) => monday.getTime() - weeksAgo * 7 * DAY + dayOff * DAY;
const A = (id, title, created, tags = [], extra = {}) => ({ id, title, done: true, archived: true, priority: 'medium', due: '', tags, subtasks: [], created, updated: created, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], courses: [], meetings: [],
  tasks: [A('long1', 'Investigate and resolve the intermittent payment gateway timeout that only happens on the staging environment during nightly batch runs', at(0, 0), ['#Dev-Work', '#infrastructure', '#payments-gateway', '#urgent'], { due: '2026-12-04' }),
          A('long2', 'Take a look at KB', at(1, 1), ['#a-very-long-tag-name-that-goes-on-and-on', '#another-quite-long-tag-name', '#third-long-tag']),
          A('a1', 'Fix case attachment', at(0, 0), ['#Development']), A('a2', 'Take a look at KB', at(0, 1), ['#Dev-Work']), A('a3', 'AWS DB patch', at(0, 2), ['#Dev-Work']), A('a4', 'Do payments', at(0, 3), ['#Support']),
          A('b1', 'Unconfirmed Payments', at(1, 0), ['#Support']), A('b2', 'make PaP paging update', at(1, 2), ['#Development']),
          A('c1', 'take SMS out of sandbox', at(3, 1), ['#Dev-Work', '#work']), A('c2', 'Old thing', at(3, 2), []),
          { id: 'live', title: 'Open task', done: false, priority: 'high', due: '', tags: ['#work'], subtasks: [], created: 1, updated: 1 }],
  ui: { view: 'tasks' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.main');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
/* weeks can fall in different months, quarters or years depending on today's
   date: open every closed parent folder (not the weeks) before checking weeks */
const openParents = async () => {
  for (let i = 0; i < 12; i++) {
    const closed = await page.$('.archive-folder:is(.lvl-year,.lvl-quarter,.lvl-month):not(.open) > .archive-folder-head');
    if (!closed) return; await closed.click();
  }
};
const heads = () => page.$$eval('.lvl-week > .archive-folder-head', hs => hs.map(h => ({ title: h.querySelector('b').textContent, open: h.getAttribute('aria-expanded') === 'true', count: h.querySelector('.archive-folder-count').textContent })));
await page.click('button:has-text("Archive")');
await page.waitForSelector('.archive-folder');
await openParents();
let h = await heads();
check('three week folders: counts 5, 3, 2', h.map(x => x.count).join() === '5,3,2', JSON.stringify(h));
check('newest week open, older ones closed', h[0].open && !h[1].open && !h[2].open);
check('only the open folder shows its tasks', (await page.$$('.archive-folder-body .cafe-taskcard')).length === 5);
check('folders are titled "Week of …" with a date range', /^Week of /.test(h[0].title) && /–/.test(await page.textContent('.lvl-week .archive-folder-title span')));
check('closed folders preview their top tags', !!(await page.$('.archive-folder.lvl-week:not(.open) .archive-folder-tags .tag')) && /#/.test(await page.locator('.archive-folder.lvl-week:not(.open) .archive-folder-tags').first().textContent()));
await page.click('.lvl-week > .archive-folder-head >> nth=1');
h = await heads();
check('clicking a folder opens it', h[1].open && (await page.$$('.archive-folder-body .cafe-taskcard')).length === 8);
await page.reload(); await page.waitForSelector('.main'); await page.click('button:has-text("Archive")'); await page.waitForSelector('.archive-folder');
h = await heads();
check('open/closed state survives a reload', h[0].open && h[1].open && !h[2].open, JSON.stringify(h));
await page.click('button:has-text("Open all folders")');
check('Open all folders', (await heads()).every(x => x.open) && !!(await page.$('button:has-text("Collapse all folders")')));
await page.click('button:has-text("Collapse all folders")');
check('Collapse all folders', (await page.$$eval('.archive-folder-head', hs => hs.every(h => h.getAttribute('aria-expanded') === 'false'))));
await openParents();   // back down to the weeks
// restore and delete from inside a folder
await page.click('.lvl-week > .archive-folder-head >> nth=0');
await page.click('.archive-folder-body .cafe-taskcard:has-text("Do payments") button[title="Restore from archive"]');
let s = await st();
check('restoring a task from a folder works', s.tasks.find(t => t.id === 'a4').archived === false);
check('the folder count drops to 4', (await heads())[0].count === '4');
page.once('dialog', d => d.accept());
await page.click('.archive-folder-body .cafe-taskcard:has-text("AWS DB patch") button[title="Delete permanently"]');
s = await st();
check('deleting a task from a folder works', !s.tasks.find(t => t.id === 'a3'));
// keyboard
await page.focus('.lvl-week > .archive-folder-head >> nth=1'); await page.keyboard.press('Enter');
check('Enter toggles a folder (keyboard)', (await heads())[1].open);
check('aria-expanded and a labelled region are present', await page.$eval('.lvl-week > .archive-folder-head >> nth=1', h => h.getAttribute('aria-controls') === h.parentElement.querySelector(':scope > .archive-folder-body[role="region"]').id));
// tag filter opens everything that matched
await page.click('.lvl-week > .archive-folder-head >> nth=1');   // close it again
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.ui.filterTag = '#Dev-Work'; localStorage.setItem('folio_v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('.main'); await page.click('button:has-text("Archive")').catch(() => {});
await page.waitForSelector('.archive-folder');
h = await heads();
check('filtering by a tag opens the folders and hides the empty ones', h.every(x => x.open) && h.length === 2 && h.map(x => x.count).join() === '2,1', JSON.stringify(h));

console.log('--- review fixes');
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.ui.filterTag = ''; localStorage.setItem('folio_v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('.main');
check('Archive toggle exposes aria-expanded', (await page.getAttribute('button:has-text("Archive")', 'aria-expanded')) !== null);
// archive a live task: its folder opens and a message says where it went
await page.evaluate(() => { localStorage.setItem('folio_archive_folders', JSON.stringify({})); });
await page.click('.task-row:has-text("Open task") button[title*="rchive"]');
const toast = await page.waitForSelector('.folio-toast', { timeout: 3000 }).then(e => e.textContent()).catch(() => '');
check('archiving says where the task went', /Archived “Open task” — it's in Week of/.test(toast), toast);
check('…and its folder is open showing it', !!(await page.$('.archive-folder.lvl-week.open .archive-row:has-text("Open task")')));
// right-click on an archived task: no Select
await page.click('.archive-row:has-text("Open task")', { button: 'right' });
const menu = await page.$$eval('.ctx-menu .ctx-item, .ctx-menu button', e => e.map(x => x.textContent.trim()));
check('right-click on an archived task has no "Select"', menu.length > 0 && !menu.some(t => /^Select$/.test(t)), menu.join(','));
await page.keyboard.press('Escape'); await page.mouse.click(5, 5);
check('closed folders have no dangling aria-controls', await page.$$eval('.archive-folder.lvl-week:not(.open) .archive-folder-head', hs => hs.every(h => !h.hasAttribute('aria-controls'))));
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
for (const vp of [{ width: 402, height: 874 }, { width: 820, height: 1180 }]) {
  const c3 = await b.newContext({ viewport: vp, isMobile: vp.width < 500, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.main'); await pg.click('button:has-text("Archive")'); await pg.waitForSelector('.archive-folder');
  const closedTitleW = await pg.$$eval('.lvl-week > .archive-folder-head .archive-folder-title', es => Math.min(...es.map(e => e.getBoundingClientRect().width)));
  check(`${vp.width}px: closed folder titles keep their width (${Math.round(closedTitleW)}px)`, closedTitleW >= 120);
  await pg.click('button:has-text("Open all folders")');
  const rowW = await pg.$$eval('.archive-row-title', es => Math.min(...es.map(e => e.getBoundingClientRect().width)));
  const tallest = await pg.$$eval('.archive-row', es => Math.max(...es.map(e => e.getBoundingClientRect().height)));
  check(`${vp.width}px: archived task titles stay readable with long tags (min width ${Math.round(rowW)}px, tallest row ${Math.round(tallest)}px)`, rowW >= 120 && tallest < 200);
  const r = await pg.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth, over: [...document.querySelectorAll('.archive-folder *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length, tap: Math.round(document.querySelector('.lvl-week > .archive-folder-head').getBoundingClientRect().height) }));
  check(`${vp.width}px: archive folders fit, tappable header (${r.tap}px)`, r.sw <= r.w && r.over === 0 && r.tap >= 44, JSON.stringify(r));
  await pg.screenshot({ path: `${OUTDIR}/archive-${vp.width}.png`, fullPage: false });
  await c3.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
