/* A course's pace is by the day — a course can be over in a day or two, so
   "13 lessons a week" for a course ending tomorrow is no help. Today and the
   end date both count as study days; long courses fall back to every-few-days
   and weekly wording. Clock pinned to Mon 21 Dec 2026, 5pm. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const L = (id, done) => ({ id, title: 'Lesson ' + id, done });
const lessons = (pre, done, todo) => [...Array.from({ length: done }, (_, i) => L(pre + 'd' + i, true)), ...Array.from({ length: todo }, (_, i) => L(pre + 't' + i, false))];
const C = (id, title, endDate, done, todo, startDate = '2026-12-21') => ({ id, emoji: '📚', title, startDate, endDate, status: 'active', color: 'blue',
  modules: [{ id: id + 'm', title: 'Module', lessons: lessons(id, done, todo) }], assignments: [], notes: '', created: 1, updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], ui: { view: 'student' },
  courses: [
    C('tmr', 'Ends tomorrow', '2026-12-22', 10, 13),
    C('tdy', 'Ends today', '2026-12-21', 2, 3),
    C('ten', 'Ends next week', '2026-12-30', 0, 13),
    C('mon', 'Ends in a month', '2027-01-31', 0, 13),
    C('yr', 'Ends in summer', '2027-06-30', 0, 13),
    /* 20 lessons over 11–30 Dec (20 days): by the end of today (day 11) that's 11 done, by yesterday 10 */
    C('bh', 'Fallen behind', '2026-12-30', 3, 17, '2026-12-11'),
    C('ah', 'Racing ahead', '2026-12-30', 15, 5, '2026-12-11'),
    C('ok', 'Spot on', '2026-12-30', 11, 9, '2026-12-11'),
    C('td', 'Doing today', '2026-12-30', 10, 10, '2026-12-11'),
    C('fu', 'Not started yet', '2027-01-30', 0, 10, '2027-01-04'),
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.clock.install({ time: new Date('2026-12-21T17:00:00') });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course', { timeout: 30000 });
let verdict = [];
const pace = async title => {
  await page.click(`.cafe-course:has-text("${title}")`);
  await page.waitForSelector('.course-pace');
  const t = (await page.textContent('.course-pace .pace-text')).replace(/\s+/g, ' ').trim();
  verdict = await page.$eval('.course-pace', el => [el.querySelector('.pace-status')?.textContent || '', el.querySelector('.pace-note')?.textContent || '', el.className]);
  await page.click('.cafe-sheet button:first-child');
  await page.waitForSelector('.cafe-course');
  return t;
};
let t = await pace('Ends tomorrow');
check('ending tomorrow: lessons a day over today and tomorrow', t === 'Pace: about 7 lessons a day — 13 lessons left, today and tomorrow to the end date', t);
check('…never "a week"', !/week/.test(t));
check('…on track: started today, 2 more today keeps you on pace', verdict[0] === 'On track' && verdict[1] === '2 more today keeps you on pace', verdict.join(' | '));
t = await pace('Ends today');
check('ending today: all of it today', t === 'Pace: all 3 lessons today — the end date is today', t);
t = await pace('Ends next week');
check('ten days: lessons a day, today included', t === 'Pace: about 2 lessons a day — 13 lessons left, 10 days to the end date, today included', t);
t = await pace('Ends in a month');
check('a month and a bit: one every few days', /^Pace: about 1 lesson every 3 days — 13 lessons left, 42 days to the end date/.test(t), t);
t = await pace('Ends in summer');
check('half a year: falls back to weeks', /^Pace: about 1 lesson every 2 weeks — 13 lessons left, ~6 months to the end date$/.test(t), t);
console.log('--- on track or not');
await pace('Fallen behind');
check('3 of 20 on day 11 of 20: behind by 7', verdict[0] === 'Behind' && /^7 lessons behind/.test(verdict[1]) && /pace-behind/.test(verdict[2]), verdict.join(' | '));
await pace('Racing ahead');
check('15 of 20: ahead by 4', verdict[0] === 'Ahead' && verdict[1] === '4 lessons ahead of pace', verdict.join(' | '));
await pace('Spot on');
check('11 of 20: on track, today\'s lessons done', verdict[0] === 'On track' && verdict[1] === "today's lessons done", verdict.join(' | '));
await pace('Doing today');
check('10 of 20: still on track — 1 more today', verdict[0] === 'On track' && verdict[1] === '1 more today keeps you on pace', verdict.join(' | '));
await page.click('.cafe-course:has-text("Not started yet")'); await page.waitForSelector('.course-pace');
check('a course that hasn\'t started has no verdict yet', !(await page.$('.pace-status')));
await page.screenshot({ path: OUTDIR + '/course-pace.png' });
await page.click('.cafe-sheet button:first-child');
await page.click('.cafe-course:has-text("Fallen behind")'); await page.waitForSelector('.course-pace');
await page.locator('.course-pace').screenshot({ path: OUTDIR + '/course-pace-behind.png' });
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
