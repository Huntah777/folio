/* Ticking a task off stops the focus timer if it's on that task (banking its
   time), records the focus the task took, and opens a 5-minute debrief whose
   notes are saved into the task's notes. A timer on something else — or a
   break — carries on beside the debrief. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const MIN = 60000;
const T = (id, title, extra = {}) => ({ id, title, done: false, priority: 'high', due: key(0), tags: [], subtasks: [], created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], courses: [], worklog: [],
  tasks: [T('pay', 'See why validate payments is not working', { timeSpent: 600, taskNotes: 'Ran locally first.' }), T('other', 'Deploy to live'), T('third', 'Update CR')],
  ui: { view: 'today' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-board');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const task = async id => (await st()).tasks.find(t => t.id === id);

console.log('--- focus on a task, then tick it off');
await page.selectOption('select[aria-label="What are you focusing on?"]', 't:pay');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.clock.runFor(10 * MIN); await page.waitForTimeout(200);
check('focusing on the task', /Focusing/.test(await page.textContent('[data-timer-card]')));
await page.click('button[aria-label="Mark \\"See why validate payments is not working\\" done"]');
await page.waitForSelector('.debrief');
check('the focus timer stops', !/Focusing|Pause/.test(await page.textContent('.cafe-top')) && /Start 25m focus/.test(await page.textContent('.cafe-top')));
let t = await task('pay');
check('its 10 minutes are banked on the task', t.done && t.timeSpent === 1200, String(t.timeSpent));
check('the focus the task took is recorded (20m)', t.focusAtDone === 1200);
const d = await page.textContent('.debrief');
check('a 5-minute debrief opens for it', /Debrief · 5:00/.test(d) && /See why validate payments/.test(d), d);
check('…showing the focus it took and that the timer stopped', /Took 20m of focus/.test(d) && /timer stopped/.test(d), d);
check('the notes box is ready to type in', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Debrief notes'));
await page.clock.runFor(2 * MIN); await page.waitForTimeout(100);
check('it counts down', /Debrief · 3:00/.test(await page.textContent('.debrief')));
await page.fill('.debrief textarea', 'It was the client secret needing to be updated.');
await page.click('.debrief button:has-text("Save to task notes")');
await page.waitForTimeout(150);
t = await task('pay');
check('debrief saved under the task\'s existing notes, with the focus time', /^Ran locally first\.\n\n\*\*Debrief · .* · 20m focus\*\*\nIt was the client secret needing to be updated\.$/.test(t.taskNotes), t.taskNotes);
check('the panel closes', !(await page.$('.debrief')));

console.log('--- a timer on something else keeps going');
await page.selectOption('select[aria-label="What are you focusing on?"]', 't:other');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.clock.runFor(5 * MIN); await page.waitForTimeout(200);
await page.click('button[aria-label="Mark \\"Update CR\\" done"]');
await page.waitForSelector('.debrief');
check('ticking a different task leaves the running timer alone', /Focusing/.test(await page.textContent('[data-timer-card]')) && /Deploy to live/.test(await page.textContent('[data-timer-card]')));
check('the debrief says no focus was logged on this one, timer not stopped', /No focus time logged/.test(await page.textContent('.debrief')) && !/timer stopped/.test(await page.textContent('.debrief')));
await page.click('[data-timer-card] button:has-text("End")'); await page.waitForTimeout(150);
check('the other task still gets its 5 minutes when you end it', (await task('other')).timeSpent === 300, String((await task('other')).timeSpent));
await page.clock.runFor(5 * MIN + 1000); await page.waitForTimeout(150);
check('after 5 minutes: time\'s up (it stays until you close it)', /time's up/.test(await page.textContent('.debrief')));
await page.click('.debrief button:has-text("Skip")');
check('skip closes without touching the notes', !(await page.$('.debrief')) && !(await task('third')).taskNotes);

console.log('--- the Tasks page');
await go(page, 'Tasks'); await page.waitForTimeout(250);
check('a done task shows the focus it took', /⏱︎ 20m/.test(await page.textContent('.cafe-taskcard:has-text("See why validate payments")')));
const before = (await st()).tasks.filter(x => x.done).length;
await page.locator('.cafe-taskcard:has-text("See why validate payments") [role="checkbox"]').first().click();
await page.waitForTimeout(200);
check('unticking doesn\'t start a debrief', !(await page.$('.debrief')) && (await st()).tasks.filter(x => x.done).length === before - 1);
await page.locator('.cafe-taskcard:has-text("Deploy to live") [role="checkbox"]').first().click();
await page.waitForSelector('.debrief');
check('ticking on the Tasks page opens the debrief too', /Deploy to live/.test(await page.textContent('.debrief')) && /Took 5m of focus/.test(await page.textContent('.debrief')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
