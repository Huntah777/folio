import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
const OUT = OUTDIR;
let fails = 0;
const check = (label, ok) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: 'block', timezoneId: 'Europe/London' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
await ctx.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  const key = off => { const d = new Date(); d.setDate(d.getDate() + off); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const mk = (id, title, o) => ({ id, emoji: '📚', title, instructor: '', platform: '', startDate: key(-10), endDate: key(10), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...o });
  const courses = [mk('a', 'Alpha Course'), mk('b', 'Beta Course'), mk('c', 'Gamma Finished', { status: 'completed', endDate: key(-5) })];
  const studyLog = {
    [key(-3)]: { secs: 7200, sessions: 3, byCourse: { a: 7200 } },
    [key(-1)]: { secs: 900 + 24000, sessions: 2, byCourse: { a: 900, c: 24000 } },
  };
  localStorage.setItem('folio_v1', JSON.stringify({ courses, coursesDeleted: [], studyLog, ui: { view: 'student' } }));
  sessionStorage.setItem('seeded', '1');
});
await page.goto(BASE + '?view=student');
await page.waitForSelector('text=Student Hub', { timeout: 30000 });
const line = async t => { const el = await page.$(`.cafe-course:has-text("${t}") .course-focus`); if (!el) return null; const x = (await el.textContent()).trim(); return x === 'No focus time yet' ? 'Not studied yet' : x.replace(/ focus.*$/, ' studied'); };
check('Alpha shows 2h 15m studied (two days summed)', await line('Alpha Course') === '2h 15m studied');
check('Beta (never studied) shows "Not studied yet"', await line('Beta Course') === 'Not studied yet');
check('finished course shows its total (6h 40m)', await line('Gamma Finished') === '6h 40m studied');
await page.screenshot({ path: `${OUT}/s1-cards.png`, clip: { x: 232, y: 440, width: 1128, height: 400 } });

// live: study Alpha for 10 minutes
await page.selectOption('select[aria-label="What are you studying?"]', { label: '📚 Alpha Course' });
await page.click('button:has-text("Start 25m focus")');
await page.clock.runFor(10 * 60 * 1000 + 500);
check('running session counts live (2h 15m + 10m = 2h 25m)', await line('Alpha Course') === '2h 25m studied');
check('other courses unaffected while Alpha runs', await line('Beta Course') === 'Not studied yet' && await line('Gamma Finished') === '6h 40m studied');
await page.click('.cafe-top button:has-text("Pause")');
await page.clock.runFor(5 * 60 * 1000);
check('paused: time stops counting', await line('Alpha Course') === '2h 25m studied');
await page.screenshot({ path: `${OUT}/s2-live.png`, clip: { x: 232, y: 440, width: 1128, height: 400 } });
await page.click('.cafe-top button:has-text("End")');
await page.waitForTimeout(200);
check('End banks the partial time with no jump or double-count (still 2h 25m)', await line('Alpha Course') === '2h 25m studied');
const log1 = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyLog);
const aTotal = Object.values(log1).reduce((s, d) => s + (d.byCourse?.a || 0), 0);
check(`stored total for Alpha = 2h15m + 10m (${aTotal}s = 8700s)`, aTotal >= 8695 && aTotal <= 8705);

// a full phase
await page.selectOption('select[aria-label="What are you studying?"]', { label: '📚 Alpha Course' });
await page.click('button:has-text("Start 25m focus")');
await page.clock.runFor(25 * 60 * 1000 + 1500);
await page.waitForSelector('text=Focus done');
check('full 25m phase adds exactly 25m, no double-count (2h 50m)', await line('Alpha Course') === '2h 50m studied');
await page.waitForTimeout(1500);
check('still 2h 50m after the next render', await line('Alpha Course') === '2h 50m studied');
check('course page "Studied" stat agrees', await (async () => { await page.click('.cafe-course:has-text("Alpha Course")'); await page.waitForSelector('text=Overall progress'); return (await page.innerText('.cafe-sheet')).includes('2h 50m'); })());
check('no page errors', errors.length === 0 || (console.log(errors), false));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
