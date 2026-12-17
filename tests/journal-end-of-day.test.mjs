/* Journal "Today": one running entry per day. Check-ins at different points of
   the day each add a timestamped section (Thinking / Doing / Feeling) and the
   entry saves as you type; End of day adds today-at-a-glance (filled in from
   Folio) and the reflection to the same entry, tagged #endofday; it's lit up
   in the evening until written. The CBT templates are gone. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const DAY = '2026-12-16', at = h => new Date(`${DAY}T${h}:00`).getTime(), MIN = 60000;
const T = (id, title, done, completedAt) => ({ id, title, done, completedAt, priority: 'medium', due: DAY, tags: [], subtasks: [], created: 1, updated: completedAt || 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], courses: [],
  tasks: [T('a', 'Deploy to live', true, at('11:00')), T('b', 'Sort out payments', true, at('15:30')), T('c', 'Still open', false, null), T('d', 'Done yesterday', true, at('11:00') - 864e5)],
  studyLog: { [DAY]: { secs: 7800, sessions: 4, byCourse: {} } },
  meetings: [{ id: 'm', title: 'StandUp', date: DAY, time: '10:00', duration: 15, attendees: '', noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1 }],
  worklog: [{ id: 'w', date: DAY, done: [{ id: '1', text: 'x' }, { id: '2', text: 'y' }, { id: '3', text: 'z' }], happened: '', convos: [], decisions: '', blockers: '', followups: [], tags: [], created: 1, updated: 1 }],
  ui: { view: 'journal' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(`${DAY}T08:40:00`) });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.eod-btn');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const day = async () => (await st()).journal.filter(e => e.day);

check('the CBT templates are gone', !/Thought record|CBT/.test(await page.textContent('.main')));
console.log('--- morning');
check('the check-in is named for the time of day', /Morning check-in/.test(await page.textContent('.eod-btn.checkin')));
await page.click('.eod-btn.checkin');
let d = await day();
check('first check-in starts today\'s entry', d.length === 1 && /^\*\*Morning · 08:40\*\*\nThinking: \nDoing: \nFeeling: $/.test(d[0].body) && d[0].tags.includes('#day'), JSON.stringify(d[0]?.body));
check('…and opens it with the cursor after "Thinking: "', await page.evaluate(() => { const el = document.activeElement; return el?.classList.contains('je-edit') && el.value.slice(0, el.selectionStart).endsWith('Thinking: '); }));
await page.keyboard.type('Calm start');
await page.waitForTimeout(150);
check('it saves as you type', /Thinking: Calm start\nDoing: /.test((await day())[0].body), (await day())[0].body);
await page.click('button:text-is("Done")');

console.log('--- midday, afternoon');
await page.clock.runFor(4 * 60 * MIN);   /* 12:40 */
check('later the same button is the Midday check-in', /Midday check-in/.test(await page.textContent('.eod-btn.checkin')));
await page.click('.eod-btn.checkin'); await page.keyboard.type('Payments bug'); await page.waitForTimeout(100);
await page.clock.runFor(2 * 60 * MIN);   /* 14:40 */
await page.click('.eod-btn.checkin');
d = await day();
check('still one entry, with each check-in in order', d.length === 1 && /Morning · 08:40[\s\S]*Calm start[\s\S]*Midday · 12:40[\s\S]*Payments bug[\s\S]*Afternoon · 14:40/.test(d[0].body), d[0].body);
check('it counts the check-ins', /3 check-ins so far/.test(await page.textContent('.main')));

console.log('--- mood through the day');
/* still in the afternoon check-in: pick a mood */
await page.click('.je-edit ~ div button[title="Okay"], .card button[title="Okay"] >> nth=-1');
await page.waitForTimeout(150);
let dm = (await day())[0];
check('picking a mood fills the empty Feeling: of this check-in', /Afternoon · 14:40\*\*\nThinking: \nDoing: \nFeeling: Okay 😐/.test(dm.body), dm.body.slice(-80));
check('…and logs it with the time', dm.moods?.length === 1 && dm.moods[0].mood === 'okay' && dm.mood === 'okay');
await page.click('.card button[title="Low"] >> nth=-1'); await page.waitForTimeout(100);
dm = (await day())[0];
check('changing it within 10 minutes corrects the last one', dm.moods.length === 1 && dm.moods[0].mood === 'low');
await page.click('button:text-is("Done")');
await page.clock.runFor(60 * MIN);   /* 15:40 */
await page.click('.eod-btn.checkin');
await page.click('.card button[title="Good"] >> nth=-1'); await page.waitForTimeout(100);
dm = (await day())[0];
check('a later check-in adds to the trail', dm.moods.length === 2 && dm.moods.map(x => x.mood).join('>') === 'low>good' && dm.mood === 'good');
check('the trail shows while writing', /14:40[\s\S]*15:40/.test(await page.textContent('.mood-trail')));
await page.click('.card button[title="Good"] >> nth=-1'); await page.waitForTimeout(100);
check('clicking the current mood again keeps it (no double entry within 10 minutes)', (await day())[0].mood === 'good' && (await day())[0].moods.length === 2);
await page.click('button:text-is("Done")');
await page.clock.runFor(30 * MIN);   /* 16:10: still feeling good */
await page.click('.eod-btn.checkin');
await page.click('.card button[title="Good"] >> nth=-1'); await page.waitForTimeout(100);
dm = (await day())[0];
check('"still good" at a later check-in is logged and fills Feeling', dm.moods.length === 3 && /Afternoon · 16:10\*\*\nThinking: \nDoing: \nFeeling: Good 🙂/.test(dm.body), JSON.stringify(dm.moods));
await page.click('button:text-is("Done")');
check('the day entry shows the trail in the feed', (await page.$$('.mood-trail-step')).length === 3);

console.log('--- evening');
await page.clock.runFor(150 * MIN);   /* 18:40 */
check('End of day is lit up in the evening', /\blit\b/.test(await page.getAttribute('.eod-btn:not(.checkin)', 'class')));
await page.click('.eod-btn:not(.checkin)');
d = await day();
const body = d[0].body;
check('End of day goes into the same entry', d.length === 1 && /Afternoon · 14:40[\s\S]*End of day · 18:40/.test(body));
check('…cursor under "How did today feel?"', await page.evaluate(() => { const el = document.activeElement; return el?.classList.contains('je-edit') && el.value.slice(0, el.selectionStart).endsWith('**How did today feel?**\n'); }));
check('today at a glance, filled in', /Done: 2 tasks — Deploy to live · Sort out payments/.test(body) && /Focus: 2h 10m/.test(body) && /Meetings: StandUp/.test(body) && /Work log: 3 things logged/.test(body) && !/Done yesterday|Still open/.test(body), body);
check('then the reflection', ['How did today feel?', 'What went well', 'What was hard', 'What I learned', 'Grateful for', 'Tomorrow\'s top 3', 'Letting go of'].every(h => body.includes(`**${h}**`)));
check('tagged #endofday; the button settles down', d[0].tags.includes('#endofday') && !/\blit\b/.test(await page.getAttribute('.eod-btn:not(.checkin)', 'class')));
check('the feed marks it as the day entry', /Day entry/.test(await page.textContent('.main')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
