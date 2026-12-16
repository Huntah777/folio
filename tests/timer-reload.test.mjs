/* The focus timer and debriefs survive a reload: a running timer carries on
   with the right time left; one that ran out while away banks its time and
   offers the break; a debrief keeps its countdown and what you'd written.
   Completing a different task leaves the timer running and the debrief sits
   beside the floating timer; several debriefs are kept as tabs. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const MIN = 60000;
const p2 = n => String(n).padStart(2, '0'); const t = new Date(); const today = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
const T = (id, title) => ({ id, title, done: false, priority: 'high', due: today, tags: [], subtasks: [], created: 1, updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], courses: [], worklog: [],
  tasks: [T('main', 'Main focus task'), T('quick', 'Quick admin task'), T('other', 'Another small task')], ui: { view: 'today' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-board');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const card = () => page.textContent('[data-timer-card]');

console.log('--- a running timer survives a reload');
await page.selectOption('select[aria-label="What are you focusing on?"]', 't:main');
await page.click('.cafe-top button:has-text("Start 25m focus")');
await page.clock.runFor(10 * MIN); await page.waitForTimeout(150);
await page.reload(); await page.waitForSelector('[data-timer-card]');
check('still focusing on the task after a reload', /Focusing/.test(await card()) && /Main focus task/.test(await card()));
check('…with the right time left (~15:00 — the reload itself takes a few seconds)', /15:00|14:5\d/.test(await card()), (await card()).slice(0, 80));

console.log('--- it ran out while away');
await page.clock.runFor(16 * MIN); await page.reload(); await page.waitForSelector('[data-timer-card]'); await page.waitForTimeout(400);
let s = await st();
check('the session is banked on the task (25m)', s.tasks.find(x => x.id === 'main').timeSpent === 25 * 60, String(s.tasks.find(x => x.id === 'main').timeSpent));
check('…and the break is offered', /take a break/i.test(await card()) && /Start break/.test(await card()), (await card()).slice(0, 80));
await page.click('[data-timer-card] button:has-text("Start break")');

console.log('--- a different task done during the break');
await go(page, 'Tasks'); await page.waitForSelector('.cafe-taskcard');
await page.locator('.cafe-taskcard:has-text("Quick admin task") [role="checkbox"]').first().click();
await page.waitForSelector('.debrief');
check('the break keeps running', !!(await page.$('[data-pom-widget]')) && /Break/i.test(await page.textContent('[data-pom-widget]')));
const overlap = await page.evaluate(() => { const a = document.querySelector('.debrief').getBoundingClientRect(), w = document.querySelector('[data-pom-widget]').getBoundingClientRect(); return !(a.right <= w.left || w.right <= a.left || a.bottom <= w.top || w.bottom <= a.top); });
check('the debrief sits beside the timer, not on it', !overlap);
await page.fill('.debrief textarea', 'Renewed the licence');
await page.clock.runFor(MIN); await page.reload(); await page.waitForSelector('.debrief');
check('the debrief survives a reload with its notes and countdown', (await page.inputValue('.debrief textarea')) === 'Renewed the licence' && /Debrief · (4:00|3:5\d)/.test(await page.textContent('.debrief')), await page.textContent('.debrief'));
check('…and so does the break', /Break/i.test(await page.textContent('[data-pom-widget]')));

console.log('--- two debriefs');
await page.locator('.cafe-taskcard:has-text("Another small task") [role="checkbox"]').first().click();
await page.waitForTimeout(200);
check('a second debrief opens; the first is kept as a tab', /Another small task/.test(await page.textContent('.debrief-title')) && /Quick admin task/.test(await page.textContent('.debrief-tabs')));
await page.click('.debrief-tabs button:has-text("Quick admin task")');
check('switch back: its notes are still there', (await page.inputValue('.debrief textarea')) === 'Renewed the licence');
await page.click('.debrief button:has-text("Save to task notes")'); await page.waitForTimeout(150);
s = await st();
check('saved to that task', /Renewed the licence/.test(s.tasks.find(x => x.id === 'quick').taskNotes || ''));
check('the other debrief is still open', /Another small task/.test(await page.textContent('.debrief')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
