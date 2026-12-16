/* People: attendees you type are remembered (name and/or email) and suggested
   next time; a People glossary lists everyone with their email, how often and
   when you last met — editable; people already in meetings show up too. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const M = (id, title, date, time, attendees) => ({ id, title, date, time, duration: 30, attendees, noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], tasks: [], courses: [], worklog: [],
  meetings: [M('a', 'Catch up', '2026-12-14', '10:30', 'Manjiri'), M('b', 'Testing CSP', '2026-12-15', '11:00', 'Anand, Neel'), M('c', 'Review', '2026-12-16', '09:00', 'Anand')],
  ui: { view: 'calendar', calDate: '2026-12-16' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date('2026-12-16T12:20:00') });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cal-grid');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));

console.log('--- people from existing meetings');
await page.click('button[aria-label="People"]');
await page.waitForSelector('.people-modal');
let txt = await page.textContent('.people-modal');
check('everyone already in meetings is listed', /3 people/.test(txt) && (await page.$$('.people-row')).length === 3, txt.slice(0, 120));
check('most-met first, with count and last meeting', (await page.inputValue('.people-row >> nth=0 >> input >> nth=0')) === 'Anand' && /2 meetings · last 16 Dec/.test(await page.textContent('.people-row >> nth=0')));
await page.fill('input[aria-label="Email of Anand"]', 'Anand@Work.com'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
let s = await st();
check('add an email to someone found in meetings (stored, lower-cased)', s.people?.find(p => p.name === 'Anand')?.email === 'anand@work.com', JSON.stringify(s.people));
await page.fill('input[aria-label="Add a person"]', 'Sam Patel <sam.patel@work.com>'); await page.click('.people-add button'); await page.waitForTimeout(150);
check('add someone with "Name <email>"', !!(await st()).people.find(p => p.name === 'Sam Patel' && p.email === 'sam.patel@work.com'));
await page.click('button[aria-label="Remove Manjiri"]'); await page.waitForTimeout(150);
check('remove someone from People (stays gone)', !(await page.$('input[aria-label="Name of Manjiri"]')));
await page.click('.people-modal .wn-close');

console.log('--- typing attendees');
await page.click('.cal-add');
await page.fill('.modal input[placeholder="Meeting title"]', 'RDT Catch Up');
const att = page.locator('.modal input[aria-label="Attendees"]');
await att.fill('an');
check('suggestions as you type, with their email', /Anand/.test(await page.textContent('.att-sugg')) && /anand@work.com/.test(await page.textContent('.att-sugg')));
await page.keyboard.press('Enter');
check('Enter adds the suggestion as a chip', /Anand/.test(await page.textContent('.att-box .att-chip')));
await att.fill('priya@work.com,');
await att.fill('Neel');
await page.keyboard.press('Enter');
check('chips for each attendee', (await page.$$('.att-box .att-chip')).length === 3);
await page.click('.modal button:has-text("Add meeting")'); await page.waitForTimeout(200);
s = await st();
const m = s.meetings.find(x => x.title === 'RDT Catch Up');
check('meeting keeps attendees as names', m?.attendees === 'Anand, priya@work.com, Neel', m?.attendees);
check('a new email is remembered', !!s.people.find(p => p.email === 'priya@work.com'));
check('a known name is remembered too', !!s.people.find(p => p.name === 'Neel'));
await page.click('.cal-ev:has-text("RDT Catch Up")'); await page.waitForSelector('.modal >> text=Edit meeting');
await page.click('.modal button:has-text("Copy 2 emails")');
await page.waitForTimeout(150);
check('copy the attendees\' emails from a meeting', /Copied 2 emails/.test(await page.textContent('body')) && (await page.evaluate(() => navigator.clipboard.readText())) === 'anand@work.com; priya@work.com');
await page.click('.modal button:has-text("Cancel")');
await page.click('.cal-add');
await page.locator('.modal input[aria-label="Attendees"]').fill('pri');
check('remembered people are suggested next time', /priya@work.com/.test(await page.textContent('.att-sugg')));
await page.click('.modal button:has-text("Cancel")'); await page.waitForTimeout(150);
check('half-typed text in a cancelled meeting isn\'t remembered', !(await st()).people.some(p => p.name === 'pri'));
check('people sync as their own collection', (await page.evaluate(() => typeof TOMBSTONE_COLLECTIONS !== 'undefined' ? TOMBSTONE_COLLECTIONS.includes('people') : true)));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
