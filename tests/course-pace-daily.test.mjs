/* A course's pace is by the day — a course can be over in a day or two, so
   "13 lessons a week" for a course ending tomorrow is no help. Today and the
   end date both count as study days; long courses fall back to every-few-days
   and weekly wording. Clock pinned to Mon 21 Dec 2026, 5pm. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const L = (id, done) => ({ id, title: 'Lesson ' + id, done });
const lessons = (pre, done, todo) => [...Array.from({ length: done }, (_, i) => L(pre + 'd' + i, true)), ...Array.from({ length: todo }, (_, i) => L(pre + 't' + i, false))];
const C = (id, title, endDate, done, todo) => ({ id, emoji: '📚', title, startDate: '2026-12-21', endDate, status: 'active', color: 'blue',
  modules: [{ id: id + 'm', title: 'Module', lessons: lessons(id, done, todo) }], assignments: [], notes: '', created: 1, updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], ui: { view: 'student' },
  courses: [
    C('tmr', 'Ends tomorrow', '2026-12-22', 10, 13),
    C('tdy', 'Ends today', '2026-12-21', 2, 3),
    C('ten', 'Ends next week', '2026-12-30', 0, 13),
    C('mon', 'Ends in a month', '2027-01-31', 0, 13),
    C('yr', 'Ends in summer', '2027-06-30', 0, 13),
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.clock.install({ time: new Date('2026-12-21T17:00:00') });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course', { timeout: 30000 });
const pace = async title => {
  await page.click(`.cafe-course:has-text("${title}")`);
  await page.waitForSelector('.course-pace');
  const t = (await page.textContent('.course-pace')).replace(/\s+/g, ' ').trim();
  await page.click('.cafe-sheet button:first-child');
  await page.waitForSelector('.cafe-course');
  return t;
};
let t = await pace('Ends tomorrow');
check('ending tomorrow: lessons a day over today and tomorrow', t === 'Pace: about 7 lessons a day — 13 lessons left, today and tomorrow to the end date', t);
check('…never "a week"', !/week/.test(t));
t = await pace('Ends today');
check('ending today: all of it today', t === 'Pace: all 3 lessons today — the end date is today', t);
t = await pace('Ends next week');
check('ten days: lessons a day, today included', t === 'Pace: about 2 lessons a day — 13 lessons left, 10 days to the end date, today included', t);
t = await pace('Ends in a month');
check('a month and a bit: one every few days', /^Pace: about 1 lesson every 3 days — 13 lessons left, 42 days to the end date/.test(t), t);
t = await pace('Ends in summer');
check('half a year: falls back to weeks', /^Pace: about 1 lesson every 2 weeks — 13 lessons left, ~6 months to the end date$/.test(t), t);
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
