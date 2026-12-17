/* Leave a task's focus session for later: its focus so far is kept on the
   task, the session waits on the task (time left, sessions), the timer frees
   up; starting the task again picks it up — and nothing is counted twice. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const MIN = 60000;
const p2 = n => String(n).padStart(2, '0'); const t = new Date(); const today = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
const T = (id, title) => ({ id, title, done: false, priority: 'high', due: today, tags: [], subtasks: [], created: 1, updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], courses: [], worklog: [],
  tasks: [T('half', 'Half-finished migration'), T('urgent', 'Urgent fix')], ui: { view: 'today' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-board');
const task = async id => (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).tasks.find(x => x.id === id);
const studyToday = () => page.evaluate(() => { const l = JSON.parse(localStorage.getItem('folio_v1')).studyLog || {}; return Object.values(l).reduce((n, d) => n + (d.secs || 0), 0); });

console.log('--- leave it for later');
await page.selectOption('select[aria-label="What are you focusing on?"]', 't:half');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.clock.runFor(10 * MIN); await page.waitForTimeout(150);
await page.click('[data-timer-card] button:has-text("Leave for later")'); await page.waitForTimeout(150);
let h = await task('half');
check('its 10 minutes are kept on the task', h.timeSpent === 600, String(h.timeSpent));
check('the session waits on the task with 15:00 left', h.parked?.remaining === 900 && h.parked.phase === 'work', JSON.stringify(h.parked));
check('the timer is free again', /Start 25m focus/.test(await page.textContent('.cafe-top')));
check('it says how to pick it up', /Left “Half-finished migration” for later — 15:00 of focus left/.test(await page.textContent('body')));

console.log('--- on the Tasks page');
await go(page, 'Tasks'); await page.waitForSelector('[data-task="half"]');
const card = await page.textContent('[data-task="half"]');
check('the card shows time left and focus so far', /15:00 left/.test(card) && /10m so far/.test(card), card);
await page.click('[data-task="half"] button[title^="Pick up where you left off"]'); await page.waitForTimeout(150);
check('play picks it up where it was', /15:00|14:5\d/.test(await page.textContent('[data-pom-widget]')) && !(await task('half')).parked);
await page.clock.runFor(15 * MIN + 1500); await page.waitForTimeout(300);
h = await task('half');
check('when it finishes, the task has 25m — not counted twice', h.timeSpent === 1500 && h.pomDone === 1, JSON.stringify({ s: h.timeSpent, p: h.pomDone }));
check('…and so does Focused today', await studyToday() === 1500, String(await studyToday()));

console.log('--- leave again, then end it');
await page.click('[data-pom-widget] button:has-text("Start break")').catch(() => {});
await page.click('[data-pom-widget] button[title="Skip to focus"]').catch(() => {});
await page.clock.runFor(5 * MIN); await page.waitForTimeout(150);
await page.click('[data-pom-widget] .pom-leave'); await page.waitForTimeout(150);
check('left again from the floating timer: +5m', (await task('half')).timeSpent === 1800, String((await task('half')).timeSpent));
await page.click('[data-task="half"] button[title^="Pick up where you left off"]');
await page.clock.runFor(3 * MIN); await page.waitForTimeout(150);
await page.click('[data-pom-widget] button[title="End session"]'); await page.waitForTimeout(150);
check('ending it later adds just the new 3 minutes', (await task('half')).timeSpent === 1980, String((await task('half')).timeSpent));

console.log('--- finishing a task that was left for later');
await page.click('[data-task="half"] button[title^="Start pomodoro"]');
await page.clock.runFor(2 * MIN); await page.click('[data-pom-widget] .pom-leave'); await page.waitForTimeout(150);
await page.locator('[data-task="half"] [role="checkbox"]').first().click(); await page.waitForTimeout(200);
h = await task('half');
check('ticking it off clears the waiting session', h.done && !h.parked && /Took 35m of focus/.test(await page.textContent('.debrief')), JSON.stringify({ d: h.done, p: h.parked }));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
