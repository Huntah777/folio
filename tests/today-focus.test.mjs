/* Today's Focus timer: a general Pomodoro that starts as "Just focus" and can
   be pointed at an open task (time + sessions land on the task) or an
   underway course. Student Hub keeps its course-only Study timer. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const T = (id, title, due, extra = {}) => ({ id, title, due, done: false, priority: 'none', tags: [], subtasks: [], created: 1, updated: 1, ...extra });
const seed = { notes: [], journal: [], folders: [], tags: [], meetings: [],
  tasks: [T('later', 'Later task', key(5)), T('over', 'Overdue task', key(-2)), T('today', 'Today task', key(0)),
    T('nodate', 'Someday task', null), T('done', 'Done task', key(0), { done: true }), T('arch', 'Archived task', key(0), { done: true, archived: true })],
  courses: [{ id: 'c1', emoji: '📚', title: 'Underway course', startDate: key(-5), endDate: key(20), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 }],
  ui: { view: 'today' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
const MIN = 60000;
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-board');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const sel = 'select[aria-label="What are you focusing on?"]';

console.log('--- the card');
check('Today shows a Focus timer', /Focus timer/.test(await page.textContent('.cafe-top')));
check('it starts as "Just focus"', (await page.$eval(sel, s => s.options[s.selectedIndex].textContent)) === 'Just focus');
const opts = await page.$$eval(`${sel} option`, o => o.map(x => x.textContent));
check('open tasks offered, nearest due first', /Overdue task · overdue/.test(opts[1]) && /Today task · today/.test(opts[2]) && /Later task/.test(opts[3]) && /Someday task/.test(opts[4]), opts.join(' | '));
check('done and archived tasks left out', !opts.some(o => /Done task|Archived task/.test(o)));
check('underway course offered', opts.some(o => /Underway course/.test(o)));

console.log('--- just focus');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.waitForTimeout(250);
const card = () => page.textContent('[data-timer-card]');
check('running card says Focusing · Focus', /Focusing/.test(await card()) && /Focus/.test(await card()));
await page.click('[data-timer-card] button:has-text("End")');
await page.waitForTimeout(200);

console.log('--- on a task');
await page.selectOption(sel, 't:today');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.waitForTimeout(250);
check('running card names the task', /Today task/.test(await card()));
/* let the focus session run out: it banks a session and its time on the task and on Today */
await page.clock.runFor(25 * MIN + 1500);
await page.waitForTimeout(300);
const s1 = await st();
const t = s1.tasks.find(x => x.id === 'today');
check('a finished session lands on the task', (t.pomDone || 0) === 1 && t.timeSpent === 25 * 60, JSON.stringify(t));
check('…and on Focused today', (s1.studyLog?.[Object.keys(s1.studyLog)[0]]?.secs || 0) === 25 * 60, JSON.stringify(s1.studyLog));
check('Today\'s stat shows it', /25m\s*Focused today/i.test(await page.textContent('.cafe-stats')), await page.textContent('.cafe-stats'));
check('then it offers the break', /take a break/i.test(await card()) && /Start break/.test(await card()), await card());
await page.click('[data-timer-card] button:has-text("End")');
await page.waitForTimeout(200);

console.log('--- on a course');
await page.selectOption(sel, 'c:c1');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.waitForTimeout(250);
check('running card names the course', /Underway course/.test(await card()));
await page.click('[data-timer-card] button:has-text("End")');

console.log('--- Student Hub unchanged');
await go(page, 'Student'); await page.waitForTimeout(250);
check('Student Hub still has the Study timer with a course picker', /Study timer/.test(await page.textContent('.main')) && !!(await page.$('select[aria-label="What are you studying?"]')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
