/* Journal "End of day" template: today at a glance filled in from Folio (tasks
   done, focus, meetings, work log), then the reflection; tagged #endofday;
   works alongside today's prompt; lit up in the evening until written. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const DAY = '2026-12-16', at = h => new Date(`${DAY}T${h}:00`).getTime();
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
await page.clock.install({ time: new Date(`${DAY}T18:30:00`) });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.eod-btn');
check('in the evening the End of day template is lit up', /\blit\b/.test(await page.getAttribute('.eod-btn', 'class')) && /How did today go\?/.test(await page.textContent('.main')));
await page.click('span:has-text("Use today\'s prompt")');
await page.click('.eod-btn');
const box = page.locator('textarea').first();
const txt = await box.inputValue();
check('today at a glance, filled in', /Today at a glance\*\* — Wednesday 16 December/.test(txt) && /Done: 2 tasks — Deploy to live · Sort out payments/.test(txt) && /Focus: 2h 10m/.test(txt) && /Meetings: StandUp/.test(txt) && /Work log: 3 things logged/.test(txt), txt.slice(0, 260));
check('…only today\'s finished tasks', !/Done yesterday|Still open/.test(txt));
check('then the reflection', ['How did today feel?', 'What went well', 'What was hard', 'What I learned', 'Grateful for', 'Tomorrow\'s top 3', 'Letting go of'].every(h => txt.includes(`**${h}**`)));
check('tagged #endofday', /#endofday/.test(await page.textContent('.main')));
check('works with today\'s prompt still on', /Replying to today's prompt/.test(await page.textContent('.main')));
await box.fill(txt.replace('**What went well**\n- ', '**What went well**\n- Payments fixed'));
await page.click('button:has-text("Save entry")'); await page.waitForTimeout(200);
const e = (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).journal[0];
check('saved with the prompt, the template and the tag', !!e.prompt && /Payments fixed/.test(e.body) && e.tags.includes('#endofday'), JSON.stringify({ p: !!e.prompt, t: e.tags }));
check('once written, the button settles down for the day', !/\blit\b/.test(await page.getAttribute('.eod-btn', 'class')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
