/* Calendar: Day · Work week · Week · Month. The time grid draws meetings at
   their real time and length (a now-line on today); clicking an empty time adds
   a meeting there; dragging moves it (day and time); clicking opens the editor,
   which also deletes and opens the meeting note. All-day items are labelled. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const M = (id, title, date, time, duration, extra = {}) => ({ id, title, date, time, duration, attendees: '', noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1, ...extra });
/* the clock: Wed 16 Dec 2026, 10:20 — the week of Mon 14 */
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], worklog: [],
  meetings: [M('su', 'StandUp', '2026-12-01', '10:00', 15, { recurrence: 'weekly', recurrenceDays: [1, 2, 3, 4, 5] }), M('csp', 'Testing CSP', '2026-12-16', '11:00', 60, { attendees: 'Anand' }), M('pl', 'Planning', '2026-12-17', '14:00', 90)],
  tasks: [{ id: 't1', title: 'Update my calendar in Folio', done: false, priority: 'high', due: '2026-12-16', tags: ['#work'], subtasks: [], created: 1, updated: 1 }],
  courses: [{ id: 'c1', emoji: '📚', title: 'Git', startDate: '2026-12-01', endDate: '2027-01-30', status: 'active', color: 'blue', modules: [], assignments: [{ id: 'a1', title: 'Git quiz', due: '2026-12-17', done: false }], notes: '', created: 1, updated: 1 }],
  ui: { view: 'calendar', calDate: '2026-12-16' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date('2026-12-16T10:20:00') });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cal-grid');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const cols = () => page.$$eval('.cal-col', c => c.length);
const col = n => page.locator('.cal-col').nth(n);

console.log('--- views');
check('a computer opens on Week: 7 days, Monday first', await cols() === 7 && /Mon/i.test(await page.textContent('.cal-col-head >> nth=0')) && /14 Dec – 20 Dec 2026/.test(await page.textContent('.cal-title')));
check('meetings are blocks at their real time and length', await page.evaluate(() => {
  const ev = [...document.querySelectorAll('.cal-ev')].find(e => /Testing CSP/.test(e.textContent)); const h = parseFloat(getComputedStyle(document.querySelector('.cal-grid')).getPropertyValue('--hour'));
  return !!ev && Math.abs(ev.getBoundingClientRect().height - (h - 2)) < 2 && /11:00–12:00/.test(ev.textContent); }));
check('repeating meetings show on each working day', (await page.$$('.cal-ev:has-text("StandUp")')).length === 5);
check('a now-line on today', !!(await page.$('.cal-col.today .cal-now')));
const wed = await page.textContent('.cal-col-head.today'), thu = await page.textContent('.cal-col-head >> nth=3');
check('all-day items are labelled: task due today', /Update my calendar in Folio/.test(wed), wed);
check('…and the assignment on its day', /Git quiz/.test(thu), thu);
await page.click('.cal-views button:has-text("Work week")');
check('Work week: Mon–Fri', await cols() === 5 && /14 Dec – 18 Dec 2026/.test(await page.textContent('.cal-title')));
await page.click('.cal-views button:has-text("Day")');
check('Day: one day', await cols() === 1 && /Wednesday, 16 December 2026/.test(await page.textContent('.cal-title')));
await page.click('.cal-nav button[aria-label="Next"]');
check('next day', /Thursday, 17 December/.test(await page.textContent('.cal-title')));
await page.click('.cal-nav button:has-text("Today")');
await page.click('.cal-views button:has-text("Month")');
check('Month: meetings listed by time and title', /10:00\s*StandUp/.test(await page.textContent('.cal-cell.today')) && !!(await page.$('.cal-cell.today .cal-mchip:has-text("Testing CSP")')));
check('Month keeps the day timeline beside it', !!(await page.$('.cal-meeting:has-text("Testing CSP") button[title="Edit meeting"]')));
await page.reload(); await page.waitForSelector('.main');
check('the view is remembered', !!(await page.$('.cal-month')));
await page.click('.cal-views button:text-is("Week")'); await page.waitForSelector('.cal-grid');
await page.click('.cal-nav button[aria-label="Next"]');
check('next week', /21 Dec – 27 Dec 2026/.test(await page.textContent('.cal-title')), await page.textContent('.cal-title'));
await page.click('.cal-nav button:has-text("Today")');

console.log('--- add, edit, move, delete');
/* an empty 14:00 on Friday */
const fri = col(4), fb = await fri.boundingBox();
const hour = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.cal-grid')).getPropertyValue('--hour')));
const startH = await page.evaluate(() => parseInt(document.querySelector('.cal-gutter span').textContent));
await fri.click({ position: { x: 20, y: (14 - startH) * hour + 4 } });
await page.waitForSelector('.modal >> text=New meeting');
check('clicking an empty time opens New meeting at that day and time', (await page.inputValue('.modal input[type="time"]')) === '14:00' && /18 Dec/.test(await page.textContent('.modal')), await page.inputValue('.modal input[type="time"]'));
await page.fill('.modal input[placeholder="Meeting title"]', 'Code review');
await page.click('.modal button:has-text("Add meeting")'); await page.waitForTimeout(200);
let s = await st();
const cr = s.meetings.find(m => m.title === 'Code review');
check('saved on that day at that time', cr && cr.date === '2026-12-18' && cr.time === '14:00', JSON.stringify(cr));
/* drag Planning (Thu 14:00) to Tue 09:00 */
const src = page.locator('.cal-ev:has-text("Planning")'), sb = await src.boundingBox();
const tue = col(1), tb = await tue.boundingBox();
await page.mouse.move(sb.x + 10, sb.y + 5); await page.mouse.down();
await page.dragAndDrop('.cal-ev:has-text("Planning")', '.cal-col >> nth=1', { sourcePosition: { x: 10, y: 5 }, targetPosition: { x: 20, y: (9 - startH) * hour + 5 } });
await page.waitForTimeout(200);
s = await st();
const pl = s.meetings.find(m => m.id === 'pl');
check('drag a meeting to another day and time', pl.date === '2026-12-15' && pl.time === '09:00', JSON.stringify({ d: pl.date, t: pl.time }));
/* one occurrence of StandUp, deleted from the editor */
await page.locator('.cal-col').nth(3).locator('.cal-ev:has-text("StandUp")').click();
await page.waitForSelector('.modal >> text=Edit meeting');
check('the editor offers the meeting note and delete', /Create meeting note/.test(await page.textContent('.modal')) && !!(await page.$('.modal button:has-text("Delete")')));
await page.click('.modal button:has-text("Delete")');
await page.click('.modal .cal-del-confirm button:has-text("This occurrence")'); await page.waitForTimeout(200);
s = await st();
check('delete just Thursday\'s StandUp', (s.meetings.find(m => m.id === 'su').exceptions || []).includes('2026-12-17') && (await page.$$('.cal-ev:has-text("StandUp")')).length === 4);
await page.click('.cal-ev:has-text("Code review")'); await page.waitForSelector('.modal >> text=Edit meeting');
page.once('dialog', d => d.accept());
await page.click('.modal button:has-text("Delete")'); await page.waitForTimeout(200);
check('delete a one-off meeting', !(await st()).meetings.some(m => m.title === 'Code review'));
check('no page errors', !errors.length, errors.join('|'));
await ctx.close();

console.log('--- phone');
const ph = await b.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
const pp = await ph.newPage();
await pp.clock.install({ time: new Date('2026-12-16T10:20:00') });
await ph.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
await pp.goto(BASE); await pp.waitForSelector('.cal-grid');
check('a phone opens on Day', (await pp.$$eval('.cal-col', c => c.length)) === 1);
check('no sideways page scroll', await pp.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await ph.close();
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
