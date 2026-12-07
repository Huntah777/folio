/* Student Hub basics: the greeting name, and the focus picker only offering
   courses that are actually underway (active, started, not past their end). */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const C = (id, title, s, e, status = 'active') => ({ id, emoji: '📚', title, startDate: key(s), endDate: key(e), status, color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [],
  courses: [C('now', 'Underway course', -5, 20), C('soon', 'Not started yet', 5, 30), C('late', 'Past its end', -40, -2), C('paused', 'Paused course', -5, 20, 'paused'), C('done', 'Finished course', -60, -10, 'completed')],
  ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
console.log('--- greeting name');
const nameBtn = 'button[aria-label="Add your name"], button[aria-label="Change your name"]';
check('the greeting has a button to set your name', !!(await page.$(nameBtn)));
await page.click(nameBtn);
await page.fill('input[aria-label="Your name"]', 'Abdul');
await page.keyboard.press('Enter');
check('greeting uses the name', /, Abdul/.test(await page.textContent('.main')));
check('name is saved (syncs with the profile)', (await st()).profile?.name === 'Abdul');
await page.click('button[aria-label="Change your name"]');
await page.fill('input[aria-label="Your name"]', 'Someone else');
await page.keyboard.press('Escape');
check('Escape cancels a change', /, Abdul/.test(await page.textContent('.main')) && (await st()).profile?.name === 'Abdul');
await page.click('.sidebar .nav-item:has-text("Today")'); await page.waitForTimeout(200);
check('Today greets with the same name', /, Abdul/.test(await page.textContent('.main')));
await page.click('.sidebar .nav-item:has-text("Student")'); await page.waitForTimeout(200);
console.log('--- focus picker');
const opts = await page.$$eval('select[aria-label="What are you studying?"] option', o => o.map(x => x.textContent));
check('only underway courses can be picked (plus General study)', opts.length === 2 && /General study/.test(opts[0]) && /Underway course/.test(opts[1]), opts.join(' | '));
await page.selectOption('select[aria-label="What are you studying?"]', 'now');
await page.locator('button:has-text("focus")').first().click();
await page.waitForTimeout(300);
check('starting focus on a course says what you are studying', /Underway course/.test(await page.textContent('[data-timer-card]')));
await page.click('[data-timer-card] button:has-text("End")');
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
