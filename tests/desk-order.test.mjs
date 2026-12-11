/* Student Hub desk ("On the desk — coming up & on hold") goes by days left,
   fewest first, whatever the course's state (not started, paused, needing a
   reschedule); courses with no end date go last. The bookshelf keeps its own
   importance order. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const C = (id, title, s, e, extra = {}) => ({ id, emoji: '📚', title, startDate: s === null ? '' : key(s), endDate: e === null ? '' : key(e), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [],
  courses: [
    C('py', 'Python for Programmers', 5, 41),
    C('os', 'Operating Systems', 10, 76),
    C('net', 'Grokking Networking', 20, 104),
    C('go', 'Golang for Programmers', 30, 230),
    C('sd', 'Grokking System Design', 40, 384),
    C('bash', 'Master the Bash Shell', 2, 13, { status: 'paused' }),     /* on hold, fewest days */
    C('late', 'Past its end', -40, -3),                                  /* needs a reschedule */
    C('nodate', 'No dates yet', null, null, { status: 'paused' }),
    C('now', 'Underway one', -5, 20),                                    /* on the shelf, not the desk */
  ], ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course');
const desk = await page.$$eval('.cafe-course:not(.cafe-book)', cs => cs.map(c => c.textContent));
const order = ['Past its end', 'Master the Bash Shell', 'Python', 'Operating Systems', 'Networking', 'Golang', 'System Design', 'No dates yet'];
const got = order.map(t => desk.findIndex(x => x.includes(t)));
check('desk goes by days left, fewest first (past due, then 13d even though paused …), no dates last', got.every((v, i) => v >= 0 && (i === 0 || v > got[i - 1])), JSON.stringify(got));
check('the underway course is on the shelf, not the desk', !desk.some(x => x.includes('Underway one')) && !!(await page.$('.cafe-book:has-text("Underway one")')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
