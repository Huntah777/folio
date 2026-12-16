/* Phone calendar: the month grid and the day's meetings below it scroll as
   one page, so a busy day's last meeting can be reached above the tab bar
   (the meetings column used to be clipped with nothing to scroll). */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const t = new Date(); const k = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
const meetings = Array.from({ length: 9 }, (_, i) => ({ id: 'm' + i, title: 'Meeting ' + (i + 1), date: k, time: `${p2(8 + i)}:00`, duration: 30, attendees: 'Team', noteId: '', recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1 }));
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings, tasks: [], courses: [], worklog: [], ui: { view: 'calendar', calDate: k } };
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [375, 667]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); localStorage.setItem('folio_cal_view', 'month'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE); await page.waitForSelector('.cal-meeting');
  console.log(`--- ${w}×${h}`);
  const last = page.locator('.cal-meeting:has-text("Meeting 9")');
  const nav = await page.locator('.mobile-nav').boundingBox();
  check('the last meeting starts out of view', (await last.boundingBox()).y > nav.y);
  /* scroll like a person would: wheel over the meetings list */
  await page.mouse.move(w / 2, h / 2);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 300);
  await page.waitForTimeout(250);
  const bb = await last.boundingBox();
  check('scrolling brings it fully into view above the tab bar', bb.y >= 0 && bb.y + bb.height <= nav.y, `${bb.y + bb.height} vs ${nav.y}`);
  check('no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
