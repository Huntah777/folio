/* Work log "Who" suggests people from People (and people in meetings) for the
   name being typed — also after a comma or bracket — without saving free text. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0'); const t = new Date(); const today = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], tasks: [], courses: [], worklog: [],
  people: [{ id: 'p-sam@work.com', name: 'Sam Patel', email: 'sam@work.com', created: 1, updated: 1 }, { id: 'p-priya', name: 'Priya', email: '', created: 1, updated: 1 }],
  meetings: [{ id: 'm', title: 'Testing CSP', date: today, time: '11:00', duration: 30, attendees: 'Anand', noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1 }],
  ui: { view: 'work' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.work-day');
const who = page.locator('input[aria-label="New conversation: who"]');
await who.fill('sa');
check('suggests people as you type, with their email', /Sam Patel/.test(await page.textContent('.who-sugg')) && /sam@work.com/.test(await page.textContent('.who-sugg')));
await page.keyboard.press('Enter');
check('Enter fills the name in', (await who.inputValue()) === 'Sam Patel');
await who.fill('Standup (pr');
await page.keyboard.press('Enter');
check('works after a bracket: "Standup (Priya"', (await who.inputValue()) === 'Standup (Priya');
await who.fill('Standup (Priya, an');
check('…and after a comma, including people from meetings', /Anand/.test(await page.textContent('.who-sugg')));
await page.click('.who-sugg button:has-text("Anand")');
await who.type(')');
await page.fill('textarea[aria-label="New conversation: what was said"]', 'Release moves to Friday');
await page.click('.work-convo.new button:has-text("Add")'); await page.waitForTimeout(200);
const s = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
check('saved as typed', s.worklog[0]?.convos[0]?.who === 'Standup (Priya, Anand)', JSON.stringify(s.worklog[0]?.convos));
check('free text isn\'t added to People', s.people.length === 2);
await page.locator('input[aria-label="Who"]').first().fill('Standup (Priya, Anand), sam');
check('an existing conversation\'s Who suggests too', /Sam Patel/.test(await page.textContent('.who-sugg')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
