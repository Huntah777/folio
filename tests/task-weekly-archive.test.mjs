/* Weekly tidy: when a Mon–Sun week ends (after Sunday 23:59) the tasks
   finished in it move to the Archive, filed under the week they were done.
   This week's done tasks, open tasks, and tasks taken back out stay put. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const at = s => new Date(s).getTime();
/* the clock: Sunday 13 Dec 2026, 23:58 */
const NOW = '2026-12-13T23:58:00';
const T = (id, title, extra) => ({ id, title, done: false, priority: 'medium', due: '', tags: [], subtasks: [], created: at('2026-11-02T09:00:00'), updated: at('2026-11-02T09:00:00'), ...extra });
const seed = { notes: [], journal: [], folders: [], tags: [], meetings: [], courses: [], worklog: [], ui: { view: 'tasks' },
  tasks: [
    T('lastwk', 'Done last week', { done: true, completedAt: at('2026-12-02T10:00:00'), updated: at('2026-12-02T10:00:00') }),
    T('legacy', 'Done long ago (no completion time)', { done: true, updated: at('2026-11-20T10:00:00') }),
    T('wed', 'Done this Wednesday', { done: true, completedAt: at('2026-12-09T12:00:00'), updated: at('2026-12-09T12:00:00') }),
    T('sun', 'Done Sunday night', { done: true, completedAt: at('2026-12-13T23:30:00'), updated: at('2026-12-13T23:30:00') }),
    T('open', 'Still open', {}),
    T('back', 'Taken back out of the archive', { done: true, completedAt: at('2026-12-01T10:00:00'), unarchivedAt: at('2026-12-05T10:00:00'), updated: at('2026-12-05T10:00:00') }),
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(NOW) });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-taskcard');
await page.waitForTimeout(300);
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const arch = async id => (await st()).tasks.find(t => t.id === id).archived === true;

console.log('--- on opening (Sunday 23:58)');
check('tasks finished in earlier weeks are archived', await arch('lastwk') && await arch('legacy'));
check('tasks finished this week stay in Done', !(await arch('wed')) && !(await arch('sun')));
check('open tasks are never archived', !(await arch('open')));
check('a task taken back out of the archive stays out', !(await arch('back')));
check('it says what it did', /moved to the Archive/.test(await page.textContent('body')));
check('Done says when it moves', /Moves to Archive when the week ends/.test(await page.textContent('.main')));

console.log('--- the week ends');
await page.clock.runFor(3 * 60 * 1000);
await page.waitForTimeout(300);
check('after Sunday 23:59 this week\'s done tasks are archived', await arch('wed') && await arch('sun'));
check('open tasks still untouched', !(await arch('open')));
const s = await st();
check('archive time recorded', s.tasks.filter(t => t.archived).every(t => t.archivedAt > 0));

console.log('--- filed by the week they were finished');
await page.click('button:has-text("Archive")');
await page.waitForSelector('.archive-folder');
/* open every folder so the week titles and their tasks are visible */
for (let i = 0; i < 12; i++) { const c = await page.$('.archive-folder:not(.open) > .archive-folder-head'); if (!c) break; await c.click(); await page.waitForTimeout(60); }
const weeks = await page.$$eval('.lvl-week', ws => ws.map(w => ({ title: w.querySelector('.archive-folder-head b').textContent, text: w.textContent })));
const wk7 = weeks.find(w => /7 Dec 2026/.test(w.title));
check('"Week of 7 Dec" holds what was done that week (made in November)', !!wk7 && /Done this Wednesday/.test(wk7.text) && /Done Sunday night/.test(wk7.text), JSON.stringify(weeks.map(w => w.title)));

console.log('--- taking one back out');
await page.hover('.archive-row:has-text("Done this Wednesday")');
await page.click('.archive-row:has-text("Done this Wednesday") button[title="Restore from archive"]');
await page.waitForTimeout(200);
check('Restore brings it back', !(await arch('wed')));
await page.clock.runFor(2 * 60 * 1000); await page.waitForTimeout(300);
check('a task you take back out isn\'t swept again', !(await arch('wed')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
