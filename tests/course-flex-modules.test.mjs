/* Flexible courses (no fixed end — aim to finish within a quarter / a year /
   2 years…) and building a big course: add the course, land on "add modules",
   add modules one after another, then paste lessons into a module. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const fk = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return fk(d); };
const inYear = (() => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return fk(d); })();
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], ui: { view: 'student' },
  courses: [
    { id: 'past', emoji: '📚', title: 'Past its aim', startDate: key(-200), endDate: '', timing: 'flex', aimMonths: 3, aimDate: key(-10), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 },
    { id: 'fixed', emoji: '📚', title: 'Fixed dates course', startDate: key(-10), endDate: key(-2), status: 'active', color: 'red', modules: [], assignments: [], notes: '', created: 1, updated: 1 },
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));

console.log('--- a flexible course past its aim');
check('says "past aim", not overdue', /10d past aim/.test(await page.textContent('.cafe-course:has-text("Past its aim")')) && !/overdue|Reschedule/i.test(await page.textContent('.cafe-course:has-text("Past its aim")')));
check('…and stays on the shelf as underway', !!(await page.$('.cafe-book:has-text("Past its aim")')));
check('a fixed course past its end still needs a reschedule', /Reschedule/.test(await page.textContent('.cafe-course:has-text("Fixed dates course")')));

console.log('--- add a flexible course');
await page.click('button:has-text("Add course")');
await page.fill('input[placeholder="Course title *"]', 'Computer Science degree');
await page.click('[role="radio"]:has-text("Flexible")');
check('flexible defaults to a year', await page.inputValue('input[aria-label="Months to finish within"]') === '12');
await page.click('.cafe-chip:has-text("2 years")');
check('presets set the months', await page.inputValue('input[aria-label="Months to finish within"]') === '24');
await page.click('.cafe-chip:has-text("A year")');
check('shows the aim date as a guide', /Aiming to finish by .* — a guide, not a deadline/.test(await page.textContent('.modal')));
await page.click('.modal button:has-text("Add course")');
await page.waitForTimeout(300);
let s = await st();
const c = s.courses.find(x => x.title === 'Computer Science degree');
check('saved as flexible with an aim a year out', c && c.timing === 'flex' && c.aimMonths === 12 && c.aimDate === inYear && !c.endDate, JSON.stringify(c && { t: c.timing, m: c.aimMonths, a: c.aimDate, e: c.endDate }));

console.log('--- straight into modules, then lessons');
check('the new course opens ready to add modules', !!(await page.$('input[aria-label="New module"]')) && await page.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'New module');
await page.fill('input[aria-label="New module"]', 'Algorithms');
await page.keyboard.press('Enter');
await page.fill('input[aria-label="New module"]', 'Operating systems');
await page.keyboard.press('Enter');
check('the module box stays open for the next one', !!(await page.$('input[aria-label="New module"]')));
check('with a hint about lessons', /“\+ Add lesson”/.test(await page.textContent('.main')));
await page.click('button:text-is("Done")');
await page.locator('button:has-text("+ Add lesson")').first().click();
await page.focus('input[aria-label="New lesson"]');
await page.evaluate(() => { const el = document.querySelector('input[aria-label="New lesson"]'); const dt = new DataTransfer(); dt.setData('text/plain', 'Big O\nSorting\nGraphs'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
await page.waitForTimeout(200);
s = await st();
const mods = s.courses.find(x => x.id === c.id).modules;
check('two modules in order', mods.map(m => m.title).join('|') === 'Algorithms|Operating systems', mods.map(m => m.title).join('|'));
check('a pasted list became three lessons in the first module', mods[0].lessons.map(l => l.title).join('|') === 'Big O|Sorting|Graphs', JSON.stringify(mods[0].lessons.map(l => l.title)));
check('course page shows the aim', /Within a year/.test(await page.textContent('.main')));
check('and the pace to get there', /Pace:.*3 lessons left.*to your aim/.test(await page.textContent('.course-pace')), await page.textContent('.course-pace'));

console.log('--- back on the hub');
await page.click('button:has-text("Courses")');
await page.waitForTimeout(200);
check('card shows months to the aim', /~12 mo to aim/.test(await page.textContent('.cafe-course:has-text("Computer Science degree")')), await page.textContent('.cafe-course:has-text("Computer Science degree")'));
await page.click('.cafe-course:has-text("Fixed dates course")');
await page.waitForTimeout(200);
check('opening another course doesn\'t open the module box', !(await page.$('input[aria-label="New module"]')));

console.log('--- switch back to fixed dates');
await page.click('button:has-text("Courses")'); await page.click('.cafe-course:has-text("Computer Science degree")'); await page.waitForTimeout(150);
await page.click('button:text-is("Edit")');
await page.click('[role="radio"]:has-text("Fixed dates")');
await page.click('.modal button:has-text("Save changes")'); await page.waitForTimeout(200);
s = await st();
const c2 = s.courses.find(x => x.id === c.id);
check('fixed again: aim cleared', c2.timing === 'fixed' && !c2.aimDate, JSON.stringify({ t: c2.timing, a: c2.aimDate }));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
