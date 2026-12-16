import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const fk = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
// a Monday in the middle of next month, so all days are in one month grid
const base = new Date(); base.setMonth(base.getMonth() + 1, 8); while (base.getDay() !== 1) base.setDate(base.getDate() + 1);
const day = n => { const d = new Date(base); d.setDate(d.getDate() + n); return fk(d); };
const M = (id, title, date, extra = {}) => ({ id, title, time: '10:00', duration: 30, attendees: '', date, noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], journal: [], folders: [], tags: [], courses: [],
  meetings: [M('one', 'Dentist', day(0)), M('wk', 'Standup', day(0), { recurrence: 'weekly', recurrenceDays: [1] })], ui: { view: 'calendar', calDate: day(0) } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); localStorage.setItem('folio_cal_view', 'month'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.cal-cell');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const occurs = (s, title, k) => page.evaluate(({ s, title, k }) => s.meetings.filter(m => m.title === title).some(m => occursOnDay(m, parseKey(k))), { s, title, k });
const cell = k => `.cal-cell:has(> div:text-is("${+k.slice(8)}"))`;
const edit = async title => { await page.click(`.cal-meeting:has-text("${title}") button[title="Edit meeting"]`); await page.waitForSelector('form'); };
const pickDay = async k => { await page.click('form button.pill'); await page.click(`.calendar-panel-day[data-k="${k}"], button:text-is("${+k.slice(8)}") >> visible=true`); };

console.log('--- one-off meeting via the editor');
await edit('Dentist');
await page.click('form button.pill');
await page.locator('button', { hasText: new RegExp(`^${+day(2).slice(8)}$`) }).last().click();
check('editor explains the move', /Moves to Wednesday/.test(await page.textContent('form')));
await page.click('form button[type="submit"]');
let s = await st();
check('one-off meeting moved to Wednesday', s.meetings.find(m => m.id === 'one').date === day(2));
check('calendar follows it to the new day', s.ui.calDate === day(2) && !!(await page.$('.cal-meeting:has-text("Dentist")')));

console.log('--- one occurrence of a weekly series');
await page.click(cell(day(7)));
await edit('Standup');
await page.click('button:has-text("This occurrence only")');
await page.click('form button.pill');
await page.locator('button', { hasText: new RegExp(`^${+day(9).slice(8)}$`) }).last().click();
await page.click('form button[type="submit"]');
s = await st();
check('that occurrence moved to the Wednesday', await occurs(s, 'Standup', day(9)) && !(await occurs(s, 'Standup', day(7))));
check('the rest of the series stays on Mondays', await occurs(s, 'Standup', day(0)) && await occurs(s, 'Standup', day(14)));

console.log('--- whole series');
await page.click(cell(day(14)));
await edit('Standup');
await page.click('form button.pill');
await page.locator('button', { hasText: new RegExp(`^${+day(15).slice(8)}$`) }).last().click();
check('editor says every occurrence moves', /Moves every occurrence 1 day later/.test(await page.textContent('form')));
await page.click('form button[type="submit"]');
s = await st();
check('series now every Tuesday', await occurs(s, 'Standup', day(1)) && await occurs(s, 'Standup', day(15)) && !(await occurs(s, 'Standup', day(14))) && s.meetings.find(m => m.id === 'wk').recurrenceDays.join() === '2');
check('the moved-out occurrence is still on its Wednesday', await occurs(s, 'Standup', day(9)));

console.log('--- drag and drop');
await page.click(cell(day(2)));
await page.dragAndDrop('.cal-meeting:has-text("Dentist")', cell(day(4)));
s = await st();
check('drag a meeting onto another day', s.meetings.find(m => m.id === 'one').date === day(4) && s.ui.calDate === day(4), s.meetings.find(m => m.id === 'one').date);
await page.click(cell(day(15)));
await page.dragAndDrop('.cal-meeting:has-text("Standup")', cell(day(17)));
s = await st();
check('dragging a series occurrence moves just that one', await occurs(s, 'Standup', day(17)) && !(await occurs(s, 'Standup', day(15))) && await occurs(s, 'Standup', day(22)));
check('no page errors', !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); localStorage.setItem('folio_cal_view', 'month'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cal-cell');
  await pg.click('.cal-meeting:has-text("Dentist") button[title="Edit meeting"]');
  const ok = await pg.evaluate(() => !!document.querySelector('form button.pill') && document.scrollingElement.scrollWidth <= innerWidth);
  check('phone: Day field in the meeting editor', ok);
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
