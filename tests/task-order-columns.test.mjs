import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const T = (id, title, priority, due, extra = {}) => ({ id, title, done: false, priority, due, tags: [], subtasks: [], created: Number(id.replace(/\D/g, '')) || 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], courses: [], meetings: [],
  tasks: [T('t1', 'Sort out Payments', 'high', key(0)),
    T('t2', 'Ensure PCI/Pal set up', 'high', key(7)),
    T('t3', 'Arrange meeting over CI/CD', 'medium', key(7)),
    T('t4', 'Edit deploy settings', 'medium', key(3)),
    T('t5', 'Late high thing', 'high', key(10)),
    T('t6', 'Overdue low thing', 'low', key(-2)),
    T('t7', 'Environmentalise sms', 'medium', ''),
    T('t8', 'Look into rollbacks', 'low', ''),
    T('t9', 'No priority errand', 'none', key(5)),
    T('t10', 'Already done', 'high', key(0), { done: true, completedAt: Date.now() })],
  ui: { view: 'tasks' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.cafe-taskcard');
const titles = sel => page.$$eval(sel, els => els.map(e => e.querySelector('.task-row span[style*="font-size: 13.5px"]')?.textContent));
const groupTitles = async label => page.evaluate(label => { const lab = [...document.querySelectorAll('span')].find(s => s.textContent.startsWith(label + ' ·')); const wrap = lab.parentElement.parentElement; return [...wrap.querySelectorAll('.cafe-taskcard .task-row span[style*="13.5px"]')].map(e => e.textContent); }, label);
console.log('--- list view: nearest date first');
const up = await groupTitles('Upcoming');
check('Upcoming: by date (the 3rd before the 7th, before the 10th), no overdue mixed in', up.join('|') === ['Edit deploy settings', 'No priority errand', 'Ensure PCI/Pal set up', 'Arrange meeting over CI/CD', 'Late high thing'].join('|'), up.join('|'));
const od = await page.evaluate(() => { const h = document.querySelector('.task-overdue-head'); return h ? [...h.parentElement.querySelectorAll('.cafe-taskcard .task-row span[style*="13.5px"]')].map(e => e.textContent) : null; });
check('overdue tasks have their own Overdue group above Today', JSON.stringify(od) === '["Overdue low thing"]' && await page.evaluate(() => { const o = document.querySelector('.task-overdue-head'), t = [...document.querySelectorAll('span')].find(s => s.textContent.startsWith('Today ·')); return o && t && (o.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }), JSON.stringify(od));
check('same date: higher priority first (high before medium on the 7th)', up.indexOf('Ensure PCI/Pal set up') < up.indexOf('Arrange meeting over CI/CD'));
const nd = await groupTitles('No date');
check('No date group still by priority', nd.join('|') === 'Environmentalise sms|Look into rollbacks', nd.join('|'));
check('List is the default layout', !(await page.$('.task-board')));

console.log('--- columns');
await page.click('.journal-switch button:has-text("Columns")');
check('four priority columns appear (High, Medium, Low, No priority)', (await page.$$eval('.task-col-head span:first-child', e => e.map(x => x.textContent))).join() === 'High,Medium,Low,No priority');
check('column counts', (await page.$$eval('.task-col-head span:last-child', e => e.map(x => x.textContent))).join() === '3,3,2,1');
const col = async name => page.evaluate(name => { const h = [...document.querySelectorAll('.task-col-head')].find(x => x.firstChild.textContent === name); return [...h.parentElement.querySelectorAll('.cafe-taskcard .task-row span[style*="13.5px"]')].map(e => e.textContent); }, name);
check('High column by date', (await col('High')).join('|') === 'Sort out Payments|Ensure PCI/Pal set up|Late high thing', (await col('High')).join('|'));
check('Medium column by date, undated last', (await col('Medium')).join('|') === 'Edit deploy settings|Arrange meeting over CI/CD|Environmentalise sms', (await col('Medium')).join('|'));
check('Low column: overdue first', (await col('Low')).join('|') === 'Overdue low thing|Look into rollbacks', (await col('Low')).join('|'));
check('finished tasks stay in a Done group below', !!(await page.$('span:text("Done · 1")')) && !(await page.$('.task-board .cafe-taskcard.done')));
check('choice is remembered on reload', await (async () => { await page.reload(); await page.waitForSelector('.task-board'); return true; })());
// actions still work from a column
await page.locator('.task-col:has(.task-col-head:has-text("Low")) .task-row:has-text("Look into rollbacks") [role="checkbox"]').click();
let s = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
check('tick a task from a column', s.tasks.find(t => t.id === 't8').done === true);
check('…it leaves the column and joins Done', !(await col('Low')).includes('Look into rollbacks'));
await page.screenshot({ path: OUTDIR + '/task-columns.png' });
await page.click('.journal-switch button:has-text("List")');
check('back to List', !(await page.$('.task-board')) && !!(await page.$('span:text("Upcoming ·")')));
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
for (const vp of [{ width: 402, height: 874 }, { width: 820, height: 1180 }]) {
  const c3 = await b.newContext({ viewport: vp, isMobile: vp.width < 500, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(([s]) => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_tasks_layout', 'columns'); localStorage.setItem('folio_theme_cafe_intro', '1'); }, [seed]);
  await pg.goto(BASE + ''); await pg.waitForSelector('.task-board');
  const r = await pg.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth, cols: new Set([...document.querySelectorAll('.task-col')].map(c => Math.round(c.getBoundingClientRect().left))).size,
    over: [...document.querySelectorAll('.task-board *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }));
  check(`${vp.width}px: columns fit (${r.cols} across), nothing off-screen`, r.sw <= r.w && r.over === 0, JSON.stringify(r));
  if (vp.width === 402) await pg.screenshot({ path: OUTDIR + '/task-columns-phone.png' });
  await c3.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
