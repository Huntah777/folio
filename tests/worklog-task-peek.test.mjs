/* Work log: a ticked-off task in Done opens — when it was done, the focus it
   took, its subtasks and notes (debriefs too) — and "Open in Tasks" shows it
   on the Tasks page, opened, even from the Archive. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0'); const t = new Date(); const today = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
const now = Date.now();
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], courses: [],
  tasks: [
    { id: 'pay', title: 'See why validate payments is not working', done: true, completedAt: now - 3600000, focusAtDone: 4320, pomDone: 3, priority: 'high', due: today, tags: ['#Support'], created: 1, updated: now,
      subtasks: [{ id: 's1', title: 'Run it locally', done: true }, { id: 's2', title: 'Check the client secret', done: true }],
      taskNotes: '- Ran locally; first error was getting the token\n\n**Debrief · Wed 16 Dec · 1h 12m focus**\nIt was the client secret needing to be updated.' },
    { id: 'old', title: 'An archived one', done: true, archived: true, completedAt: now - 10 * 864e5, priority: 'low', due: '', tags: [], subtasks: [], created: now - 10 * 864e5, updated: now - 10 * 864e5, taskNotes: 'Old notes' },
  ],
  worklog: [{ id: 'w', date: today, done: [{ id: 'd1', text: 'See why validate payments is not working', taskId: 'pay' }, { id: 'd2', text: 'Something typed by hand' }, { id: 'd3', text: 'An archived one', taskId: 'old' }],
    happened: '', convos: [], decisions: '', blockers: '', followups: [], tags: [], created: 1, updated: 1 }],
  ui: { view: 'work' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.work-day');
check('ticked-off tasks have a Task button; typed items don\'t', (await page.$$('.work-open-task')).length === 2);
await page.click('.work-open-task >> nth=0');
await page.waitForSelector('.task-peek');
const txt = await page.textContent('.task-peek');
check('shows when it was done and the focus it took', /Done /.test(txt) && /1h 12m focus/.test(txt) && /3 sessions/.test(txt) && /high priority/.test(txt), txt.slice(0, 200));
check('…its subtasks', /Subtasks · 2\/2/.test(txt) && /Check the client secret/.test(txt));
check('…and its notes, debrief included', /client secret needing to be updated/.test(txt) && /#Support/.test(txt));
await page.click('.task-peek button:has-text("Open in Tasks")');
await page.waitForSelector('[data-task="pay"]'); await page.waitForTimeout(400);
check('Open in Tasks shows it on the Tasks page, opened up', await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).ui.view) === 'tasks'
  && /Check the client secret/.test(await page.textContent('[data-task="pay"]')));
await page.click('.sidebar [data-nav="journal"]'); await page.waitForTimeout(200);
if (!(await page.$('.work-day'))) await page.click('.journal-switch button:has-text("Work")');
await page.waitForSelector('.work-day');
await page.click('.work-open-task >> nth=1'); await page.click('.task-peek button:has-text("Open in Tasks")');
await page.waitForSelector('[data-task="old"]', { timeout: 5000 }).catch(() => {});
check('…even from the Archive: its folder opens and the task opens to read', !!(await page.$('[data-task="old"]')) && /Old notes/.test(await page.textContent('.task-peek')));
await page.click('.task-peek button:has-text("Close")');
await page.click('[data-task="old"] .archive-row-open');
check('archived tasks open to read from the Archive too', /An archived one/.test(await page.textContent('.task-peek')) && !(await page.$('.task-peek button:has-text("Open in Tasks")')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
