import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], courses: [], meetings: [],
  tasks: [
    { id: 'p', title: 'Parent task', done: false, priority: 'medium', due: '', tags: [], created: 1, updated: 1,
      subtasks: [{ id: 's1', title: 'Step one', done: false }, { id: 's2', title: 'Step two', done: false }] },
    { id: 'q', title: 'Plain task', done: false, priority: 'medium', due: '', tags: [], subtasks: [], created: 1, updated: 1 },
  ], ui: { view: 'tasks' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.main');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const row = t => `.task-row:has-text("${t}")`;
const parentTick = () => page.locator(`${row('Parent task')} [role="checkbox"]`);
const clickSub = title => page.evaluate(t => { const el = [...document.querySelectorAll('span')].find(x => x.textContent === t); el.previousElementSibling.click(); }, title);
const parentDone = async () => (await st()).tasks.find(t => t.id === 'p').done;

console.log('--- open subtasks block completion');
await parentTick().click({ force: true });
check('ticking a task with open subtasks does nothing', !(await parentDone()));
check('…and says why', !!(await page.$('.folio-toast:has-text("Finish 2 subtasks")')), await page.textContent('body').then(t => t.match(/Finish[^.]*/)?.[0]));
check('the tick looks locked', await parentTick().getAttribute('aria-disabled') === 'true');
await page.waitForTimeout(4300);
check('the message goes away by itself', !(await page.$('.folio-toast')));
check('tapping a locked task opens its subtasks so you can see what\'s left', !!(await page.$('text=Step one')));
// Today board also respects it
await page.click('.sidebar .nav-item:has-text("Today")'); await page.waitForTimeout(200);
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.tasks.find(t => t.id === 'p').due = new Date().toISOString().slice(0, 10); localStorage.setItem('folio_v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('.main');
const chalk = page.locator('button.cafe-chalk-tick[aria-label="Mark \\"Parent task\\" done"]');
if (await chalk.count()) { await chalk.click({ force: true }); check('Today board: locked task does not complete', !(await parentDone()));
  check('Today board: says why', !!(await page.$('.folio-toast:has-text("Finish 2 subtasks")'))); }
else check('Today board: parent task appears (due today)', false, 'no chalk tick');

console.log('--- finishing subtasks unlocks it');
await page.click('.sidebar .nav-item:has-text("Tasks")');
await page.locator(`${row('Parent task')} button.icon-btn`).first().click();
await clickSub('Step one');
check('one subtask done: parent still locked', !(await parentDone()));
await parentTick().click({ force: true });
check('still blocked with 1 left', !(await parentDone()) && !!(await page.$('.folio-toast:has-text("Finish 1 subtask ")')));
await clickSub('Step two');
await parentTick().click();
let s = await st();
check('all subtasks done: parent can be completed', s.tasks.find(t => t.id === 'p').done === true && s.tasks.find(t => t.id === 'p').completedAt > 0);

console.log('--- unticking a subtask reopens the finished task');
await clickSub('Step two');
s = await st();
check('unticking a subtask of a finished task reopens it', s.tasks.find(t => t.id === 'p').done === false && s.tasks.find(t => t.id === 'p').completedAt === null);
await clickSub('Step two');
await parentTick().click();
check('complete again', (await parentDone()) === true);

console.log('--- adding a subtask to a finished task reopens it');
await page.fill('input[placeholder="Add subtask…"] >> nth=0', 'Step three');
await page.keyboard.press('Enter');
s = await st();
check('new subtask reopens the parent', s.tasks.find(t => t.id === 'p').done === false && s.tasks.find(t => t.id === 'p').subtasks.length === 3);

console.log('--- tasks without subtasks are unaffected');
await page.locator(`${row('Plain task')} [role="checkbox"]`).click();
s = await st();
check('plain task completes as before', s.tasks.find(t => t.id === 'q').done === true);
await page.locator(`${row('Plain task')} [role="checkbox"]`).click();
s = await st();
check('and unticks', s.tasks.find(t => t.id === 'q').done === false);

console.log('--- edge cases');
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); const t = n => ({ id: n, title: n, done: false, priority: 'low', due: '', tags: [], created: 1, updated: 1 });
  s.tasks = [...s.tasks,
    { ...t('legacy'), done: true, completedAt: Date.now(), subtasks: [{ id: 'l1', title: 'old open sub', done: false }] },
    { ...t('nosubs') /* no subtasks field at all */ },
    ...Array.from({ length: 30 }, (_, i) => ({ ...t('filler' + i), subtasks: [] })),
    { ...t('lockedlast'), subtasks: [{ id: 'z1', title: 'last sub', done: false }] }];
  localStorage.setItem('folio_v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('.main');
// a task far down a long list: the message is still on screen
await page.locator('.task-row:has-text("lockedlast") [role="checkbox"]').scrollIntoViewIfNeeded();
await page.locator('.task-row:has-text("lockedlast") [role="checkbox"]').click({ force: true });
const vis = await page.$eval('.folio-toast', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 100; }).catch(() => false);
check('the message is visible even when the list is scrolled down', vis);
// legacy completed task with an open subtask: can be unticked, then is locked like any other
await page.locator('.task-row:has-text("legacy") [role="checkbox"]').click({ force: true });
s = await st();
check('a task finished before this rule can still be unticked', s.tasks.find(t => t.id === 'legacy').done === false);
await page.locator('.task-row:has-text("legacy") [role="checkbox"]').click({ force: true });
check('…and is then locked until its subtask is done', (await st()).tasks.find(t => t.id === 'legacy').done === false);
// a task with no subtasks list at all: completing and adding a subtask both work
await page.locator('.task-row:has-text("nosubs") [role="checkbox"]').click();
check('a task with no subtasks list still completes', (await st()).tasks.find(t => t.id === 'nosubs').done === true);
await page.locator('.task-row:has-text("nosubs") [role="checkbox"]').click();
await page.locator('.task-row:has-text("nosubs") button.icon-btn').first().click();
await page.locator('.cafe-taskcard:has-text("nosubs") input[placeholder="Add subtask…"]').fill('first sub');
await page.keyboard.press('Enter');
check('…and can get a subtask (no crash)', (await st()).tasks.find(t => t.id === 'nosubs').subtasks?.length === 1);
check('toast hides when tapped', await (async () => { await page.locator('.task-row:has-text("nosubs") [role="checkbox"]').click({ force: true }); await page.click('.folio-toast'); return !(await page.$('.folio-toast')); })());
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  const sd = JSON.parse(JSON.stringify(seed)); sd.tasks = [...Array.from({ length: 25 }, (_, i) => ({ id: 'f' + i, title: 'filler ' + i, done: false, priority: 'none', due: '', tags: [], subtasks: [], created: 1, updated: 1 })), { id: 'last', title: 'Final task', done: false, priority: 'high', due: '', tags: [], created: 1, updated: 1, subtasks: [{ id: 'x', title: 'x sub', done: false }] }];
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, sd);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-taskcard');
  const tick = pg.locator('.task-row:has-text("Final task") [role="checkbox"]');
  await tick.scrollIntoViewIfNeeded(); await tick.tap({ force: true });
  await pg.waitForSelector('.folio-toast', { timeout: 3000 }).catch(() => {});
  const r = await pg.evaluate(() => { const e = document.querySelector('.folio-toast'); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, left: b.left, right: b.right, w: innerWidth }; });
  check('phone: scrolled to the bottom, the message still shows on screen', !!r && r.top >= 0 && r.left >= 0 && r.right <= r.w, JSON.stringify(r));
  check('phone: the task did not complete', (await pg.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).tasks.find(t => t.id === 'last').done)) === false);
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
