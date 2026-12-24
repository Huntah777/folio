/* Study reminders: a daily "Time to revise" (lessons due a revision, flashcards
   due) and course deadline reminders (14/7/3/1 days before the end date or
   aim, on the day, and the day after if lessons are left). The push Worker
   and the app work them out with the same code — checked here — so a pushed
   reminder and a locally timed one share an id and show once. Settings →
   Notifications turns them on/off, picks the time and previews today's; a
   tap opens Study (or the course). Clock pinned to Mon 21 Dec 2026, 8am UK. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium, BASE, ROOT } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };

console.log('--- one piece of code in both places');
const block = f => { const s = fs.readFileSync(f, 'utf8'); const a = s.indexOf('/* >>> study-notify'), b = s.indexOf('/* <<< study-notify */'); return a >= 0 && b > a ? s.slice(a, b) : null; };
const inApp = block(ROOT + '/src/app.jsx'), inWorker = block(ROOT + '/push-worker/src/index.js');
check('the study-notify block is in the app and the Worker', !!inApp && !!inWorker);
check('…and identical in both', inApp === inWorker, 'they differ — copy one over the other');

const T = s => new Date(s).getTime();
const L = (id, title, extra = {}) => ({ id, title, done: false, ...extra });
const course = { id: 'git', emoji: '📚', title: 'Learn Git', startDate: '2026-12-11', endDate: '2026-12-28', status: 'active', color: 'blue', assignments: [], notes: '', created: 1, updated: 1,
  modules: [{ id: 'm1', title: 'Intro', lessons: [
    L('l1', 'What is Source Control?', { done: true, doneAt: T('2026-12-20T10:00:00Z'), revisions: 0 }),           /* due 21 Dec */
    L('l2', 'Installing Git', { done: true, doneAt: T('2026-12-15T10:00:00Z'), revisions: 1, lastRevised: T('2026-12-20T10:00:00Z') }), /* due 23 Dec */
    L('l3', 'Staging', { done: true, doneAt: T('2026-12-19T10:00:00Z'), revisions: 0 }),                          /* has cards */
    L('l4', 'Old one', { done: true }),                                                                           /* legacy: no date */
    ...Array.from({ length: 16 }, (_, i) => L('t' + i, 'Todo ' + i)),
  ] }] };
const C = (id, title, extra, todo = 3) => ({ id, emoji: '📚', title, status: 'active', color: 'red', assignments: [], notes: '', created: 1, updated: 1,
  modules: [{ id: id + 'm', title: 'M', lessons: Array.from({ length: todo }, (_, i) => L(id + i, 'L' + i)) }], ...extra });
const state = {
  notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [],
  ui: { view: 'today', timezone: 'Europe/London' },
  courses: [course,
    C('py', 'Python', { timing: 'flex', aimMonths: 3, aimDate: '2026-12-22', startDate: '', endDate: '' }),
    C('old', 'Old course', { startDate: '2026-11-01', endDate: '2026-12-20' }, 2),
    C('fin', 'Finished', { status: 'completed', startDate: '2026-11-01', endDate: '2026-12-21' }),
    C('pause', 'Paused one', { status: 'paused', startDate: '2026-11-01', endDate: '2026-12-22' }),
    C('far', 'Far away', { startDate: '2026-12-01', endDate: '2026-12-30' }),
    C('none', 'All done', { startDate: '2026-12-01', endDate: '2026-12-22' }, 0),
  ],
  flashcards: [
    { id: 'c1', courseId: 'git', lessonId: 'l3', front: 'a', back: 'b', created: 1, srs: { due: T('2026-12-21T15:00:00Z') } }, /* due today */
    { id: 'c2', courseId: 'git', front: 'a', back: 'b', created: T('2026-12-20T10:00:00Z') },                                 /* new, written yesterday: due today */
    { id: 'c3', courseId: 'git', front: 'a', back: 'b', created: T('2026-12-21T07:00:00Z') },                                 /* new today: due tomorrow */
    { id: 'c4', courseId: 'git', front: 'a', back: 'b', created: 1, srs: { due: T('2026-12-25T09:00:00Z') } },
  ],
};

console.log('--- the Worker');
const W = await import(pathToFileURL(ROOT + '/push-worker/src/index.js').href);
const today = { y: 2026, mo: 12, d: 21, key: '2026-12-21' };
let plan = W.buildStudySchedule(state, 'Europe/London', today);
const byId = id => plan.find(n => n.id === id);
console.log(plan.map(n => `${n.id} | ${n.title} | ${n.body}`).join('\n'));
check('revision: one "Time to revise" for today', byId('study-revise-2026-12-21')?.title === 'Time to revise');
check('…naming the lesson due and counting cards due (not ones revised by cards, not new-today cards)', byId('study-revise-2026-12-21')?.body === '1 lesson to revise: What is Source Control? · 2 flashcards due', byId('study-revise-2026-12-21')?.body);
check('…opens Study', byId('study-revise-2026-12-21')?.url === '/?view=student');
check('7 days to go: "ends in 7 days", the daily pace and how far behind', byId('study-course-git-2026-12-21')?.title === 'Learn Git ends in 7 days' && byId('study-course-git-2026-12-21')?.body === '16 lessons left — about 2 lessons a day · 8 lessons behind schedule', byId('study-course-git-2026-12-21')?.body);
check('…and opens that course', byId('study-course-git-2026-12-21')?.url === '/?view=student&course=git');
check('a flexible course: "your aim is tomorrow"', byId('study-course-py-2026-12-21')?.title === 'Python: your aim is tomorrow' && byId('study-course-py-2026-12-21')?.body === '3 lessons left — about 2 lessons a day', JSON.stringify(byId('study-course-py-2026-12-21')));
check('the day after the end date, lessons left: "was due yesterday"', byId('study-course-old-2026-12-21')?.title === 'Old course was due yesterday' && /^2 lessons left — keep going, or move the end date/.test(byId('study-course-old-2026-12-21')?.body || ''));
check('no reminder for completed, paused, far-off or finished courses', !['fin', 'pause', 'far', 'none'].some(id => byId(`study-course-${id}-2026-12-21`)));
check('all at 09:00 UK time by default', plan.every(n => n.fireAt === T('2026-12-21T09:00:00Z') && n.type === 'study'));
plan = W.buildStudySchedule({ ...state, studyNotify: { on: true, time: '18:30', revise: false, deadlines: true } }, 'Europe/London', today);
check('a chosen time, and revision reminders turned off', plan.length === 3 && plan.every(n => n.fireAt === T('2026-12-21T18:30:00Z')) && !byId('study-revise-2026-12-21'));
plan = W.buildStudySchedule({ ...state, studyNotify: { on: true, time: '09:00', revise: true, deadlines: false } }, 'Europe/London', today);
check('deadline reminders turned off', plan.length === 1 && !!byId('study-revise-2026-12-21'));
plan = W.buildStudySchedule({ ...state, studyNotify: { on: false } }, 'Europe/London', today);
check('all study reminders off', plan.length === 0);
const { schedule } = await W.buildSchedule(state, 'Europe/London', [today, { y: 2026, mo: 12, d: 22, key: '2026-12-22' }]);
check('the Worker\'s plan includes them', schedule.filter(n => n.type === 'study').length === 4);
const ny = W.buildStudySchedule({ ...state, ui: { timezone: 'America/New_York' } }, 'America/New_York', today);
check('in another timezone they land at 09:00 there', ny.length && ny.every(n => n.fireAt === T('2026-12-21T14:00:00Z')));

console.log('--- the app');
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block', timezoneId: 'Europe/London' });
const page = await ctx.newPage();
await page.clock.install({ time: new Date('2026-12-21T08:00:00Z') });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, state);
await page.goto(BASE); await page.waitForSelector('.main');
const local = await page.evaluate(() => studyScheduleLocal(JSON.parse(localStorage.getItem('folio_v1'))));
const worker = W.buildStudySchedule(state, 'Europe/London', today);
check('the app works out exactly the same reminders as the Worker (same ids, words, time)', JSON.stringify(local) === JSON.stringify(worker), JSON.stringify(local).slice(0, 200));

await page.click('.sidebar [aria-label="Settings"], .sidebar button[title="Settings"]').catch(async () => { await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); }); });
if (!(await page.$('text=Notifications'))) { await page.goto(BASE + '?view=admin'); }
await page.click('button:has-text("Notifications")');
await page.waitForSelector('.study-notify');
const previews = await page.$$eval('[data-testid="study-preview"]', els => els.map(e => e.textContent));
check('Settings → Notifications previews today\'s study reminders', previews.length === 4 && previews.some(t => /Time to revise/.test(t)) && previews.some(t => /Learn Git ends in 7 days/.test(t)), previews.join(' | '));
await page.locator('.study-notify').screenshot({ path: ROOT + '/tests/.output/study-notify.png' });
check('…at 09:00', /Today at 09:00/.test(await page.textContent('.study-notify')));
check('the Upcoming list includes them', await page.$$eval('text=Time to revise', els => els.length) >= 2 && !!(await page.$('text=Old course was due yesterday >> nth=1')));
await page.fill('input[aria-label="Study reminder time"]', '19:15');
await page.waitForTimeout(100);
let sn = (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).studyNotify;
check('changing the time is saved (and synced)', sn?.time === '19:15' && sn.on === true, JSON.stringify(sn));
await page.click('.study-notify .sn-row.sub:has-text("Courses running out") input');
sn = (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).studyNotify;
check('deadline reminders can be turned off on their own', sn?.deadlines === false && sn.revise === true);
check('…and the preview follows', (await page.$$('[data-testid="study-preview"]')).length === 1);
await page.click('input[aria-label="Study reminders"]');
sn = (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).studyNotify;
check('all study reminders off', sn?.on === false && /Off — nothing study-related/.test(await page.textContent('.study-notify')));

console.log('--- tapping a reminder');
await page.goto(BASE + '?view=student&course=git');
await page.waitForSelector('text=Overall progress', { timeout: 8000 }).catch(() => null);
check('/?view=student&course=git opens that course', /Learn Git/.test(await page.textContent('.main')) && !!(await page.$('text=Overall progress')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
