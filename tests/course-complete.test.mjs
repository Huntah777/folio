/* A course can be closed at any time: overdue, not started yet, with lessons
   left or with revision still to come. Revision carries on afterwards, the
   deadline/overdue/missed notices stop, and it can be reopened.
   Clock pinned to Mon 21 Dec 2026, 5pm. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d !== undefined ? `  (${d})` : '')); };
const T = s => new Date(s).getTime();
const C = (id, title, extra = {}) => ({ id, emoji: '📚', title, startDate: '2026-11-01', endDate: '2026-12-10', status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const L = (id, title, extra = {}) => ({ id, title, done: false, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], flashcards: [], ui: { view: 'student' }, courses: [
  C('git', 'Learn Git', { modules: [{ id: 'm1', title: 'Intro', lessons: [
    L('l1', 'Source control', { done: true, doneAt: T('2026-12-20T10:00:00'), revisions: 0 }),
    L('l2', 'Committing', { planDate: '2026-12-05' }),
  ] }] }),
  C('soon', 'Learn Rust', { startDate: '2027-02-01', endDate: '2027-04-01' }),
  C('path', 'Backend path', { kind: 'path', endDate: '2027-04-01' }),
  C('k1', 'Path Python', { pathId: 'path', pathOrder: 0, endDate: '2027-04-01', status: 'paused' }),
  C('k2', 'Path Linux', { pathId: 'path', pathOrder: 1, endDate: '2027-04-01', status: 'completed' }),
] };
const b = await chromium.launch();
const errors = [];
async function open(viewport) {
  const ctx = await b.newContext({ viewport, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-12-21T17:00:00') });
  page.on('pageerror', e => errors.push(e.message));
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE); await page.waitForSelector('.cafe-course', { timeout: 30000 });
  return page;
}
const page = await open({ width: 1280, height: 1000 });
const course = async id => { await page.waitForTimeout(100); return page.evaluate(i => JSON.parse(localStorage.getItem('folio_v1')).courses.find(c => c.id === i), id); };
const until = async (id, st) => { for (let i = 0; i < 40; i++) { const c = await course(id); if (c.status === st) return c; } return course(id); };
const card = t => page.locator('.cafe-course', { hasText: t });
const back = () => page.click('.cafe-sheet button:has-text("Courses")');

console.log('--- from the page of an overdue course');
check('it starts as overdue, needing a reschedule', /Reschedule/.test(await card('Learn Git').textContent()));
check('its planned lesson counts as missed', /Missed/.test(await page.textContent('.cafe-board')));
await card('Learn Git').click();
await page.waitForSelector('.course-complete');
await page.click('.course-complete');
let c = await until('git', 'completed');
check('one tap completes it, lessons left and all', c.status === 'completed' && c.completedAt > 0, c.status);
check('the lesson left stays unticked', c.modules[0].lessons[1].done === false);
const sheet = await page.textContent('.cafe-sheet');
check('the page says Completed, with the date', /StatusCompleted/.test(sheet) && /21 Dec 2026/.test(sheet));
check('nothing says overdue, reschedule or missed', !/overdue|Reschedule|Missed/i.test(sheet));
check('its revision is still listed', /Revise: Source control/.test(sheet));
check('a note says what was left and that revision carries on', /with 1 lesson left — revision carries on/.test(await page.textContent('body')));
await page.screenshot({ path: OUTDIR + '/course-complete-page.png' });
await back(); await page.waitForSelector('.cafe-course');
check('it moves to Finished, with its revision count', /Finished/.test(await card('Learn Git').textContent()) && /1 lesson to revise/.test(await card('Learn Git').textContent()));
const board = await page.textContent('.cafe-board');
check('revision still comes up; the missed lesson doesn\'t', /Source control/.test(board) && !/Committing/.test(board));

console.log('--- reminders');
const notes = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); return studyNotifications(s, '2026-12-11', ms => fmtKey(new Date(ms))).map(n => n.title).concat('|', studyNotifications(s, '2026-12-21', ms => fmtKey(new Date(ms))).map(n => n.title)); });
check('no deadline reminder, still a revision one', !notes.some(t => /Learn Git/.test(t)) && notes.includes('Time to revise'), notes.join());

console.log('--- reopen, then complete from the card');
await card('Learn Git').click(); await page.click('.course-reopen');
c = await until('git', 'active');
check('reopen puts it back', c.status === 'active' && !c.completedAt);
await back(); await page.waitForSelector('.card-complete');
await page.screenshot({ path: OUTDIR + '/course-complete-card.png' });
await page.click('button[aria-label="Mark Learn Git completed"]');
check('the overdue card can be completed without opening it', (await until('git', 'completed')).status === 'completed' && !(await page.$('.cafe-sheet .course-reopen')));

console.log('--- not started, and through Edit');
await card('Learn Rust').click(); await page.click('.course-complete');
await until('soon', 'completed');
check('a course that hasn\'t started says Completed, not "Not started"', /StatusCompleted/.test(await page.textContent('.cafe-sheet')));
await page.click('.course-reopen'); await until('soon', 'active');
await page.click('.cafe-sheet button:text-is("Edit")');
await page.locator('.modal select').filter({ has: page.locator('option[value="completed"]') }).selectOption('completed');
await page.click('button:has-text("Save changes")');
check('the status in Edit works the same and records the date', (await until('soon', 'completed')).completedAt > 0);
await back();

console.log('--- a path');
await card('Backend path').click(); await page.click('.course-complete');
await until('path', 'completed');
check('completing a path closes the courses in it', (await course('k1')).status === 'completed');
await page.click('.course-reopen'); await until('path', 'active');
check('reopening restores the ones closed with it, as they were', (await course('k1')).status === 'paused' && (await course('k2')).status === 'completed');

console.log('--- phone');
const ph = await open({ width: 390, height: 844 });
await ph.locator('.cafe-course', { hasText: 'Learn Git' }).click();
await ph.waitForSelector('.course-complete');
await ph.screenshot({ path: OUTDIR + '/course-complete-phone.png' });
check('the buttons fit on a phone', await ph.evaluate(() => { const r = [...document.querySelectorAll('.cafe-sheet button')].find(x => x.textContent === 'Delete').getBoundingClientRect(); return r.right <= innerWidth && document.querySelector('.cafe-scroll').scrollWidth <= innerWidth; }));

check('no page errors', errors.length === 0, errors.join(' | '));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
