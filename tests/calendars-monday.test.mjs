import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], folders: [], tags: [], meetings: [],
  tasks: [{ id: 't', title: 'A task', done: false, priority: 'medium', due: '', tags: [], subtasks: [], created: 1, updated: 1 }],
  journal: [{ id: 'j', date: key(-1), created: 1, updated: 1, body: 'entry', prompt: null, mood: 'good', tags: [] }],
  meetings: [{ id: 'm1', title: 'Weekly sync', time: '10:00', duration: 30, attendees: '', date: key(0), recurrence: 'weekly', recurrenceDays: [0, 1, 3], recurrenceEnd: '', updated: 1 }],
  courses: [{ id: 'c', emoji: '📚', title: 'Course', startDate: key(-5), endDate: key(30), status: 'active', color: 'blue', modules: [{ id: 'm', title: 'M', lessons: [{ id: 'l', title: 'Lesson', done: false }] }], assignments: [], notes: '', created: 1, updated: 1 }],
  ui: { view: 'calendar' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); localStorage.setItem('folio_cal_view', 'month'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.cal-cell');
const nav = v => page.click(`.sidebar .nav-item:has-text("${v}")`);

/* every first-of-month cell must sit under the right weekday header */
const gridAligned = (page, headerSel, cellSel) => page.evaluate(({ headerSel, cellSel }) => {
  const heads = [...document.querySelectorAll(headerSel)];
  const cells = [...document.querySelectorAll(cellSel)];
  if (heads.length !== 7 || !cells.length) return { ok: false, why: `heads ${heads.length} cells ${cells.length}` };
  const cx = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  const bad = cells.filter(c => { const k = c.getAttribute('data-k'); if (!k) return false; const [y, m, d] = k.split('-').map(Number); const wd = new Date(y, m - 1, d).getDay(); const idx = (wd + 6) % 7; return Math.abs(cx(c) - cx(heads[idx])) > 6; });
  return { ok: bad.length === 0, texts: heads.map(h => h.textContent).join(''), n: cells.length };
}, { headerSel, cellSel });

console.log('--- Calendar page month grid');
const heads = await page.$$eval('.cal-cell', () => []).then(() => page.evaluate(() => { const g = document.querySelector('.cal-cell').parentElement.previousElementSibling; return [...g.children].map(c => c.textContent).join(','); }));
check('headers run Mon → Sun', heads === 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', heads);
const monthOk = await page.evaluate(() => {
  const g = document.querySelector('.cal-cell').parentElement; const hdr = g.previousElementSibling.children;
  const cells = [...g.children]; const cx = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  const d = new Date(); const first = new Date(d.getFullYear(), d.getMonth(), 1); const idx = (first.getDay() + 6) % 7;
  const firstCell = cells.filter(c => c.className.includes('cal-cell') && !c.className.includes('empty'))[0];
  return Math.abs(cx(firstCell) - cx(hdr[idx])) < 6;
});
check('the 1st of the month sits under its real weekday', monthOk);

console.log('--- date picker pop-up (Tasks, due date)');
await nav('Tasks'); await page.waitForSelector('button.pill:has-text("Due date")');
await page.click('button.pill:has-text("Due date")'); await page.waitForSelector('button[data-k]');
const heads2 = await page.evaluate(() => { const first = document.querySelector('button[data-k]'); return [...first.parentElement.previousElementSibling.children].map(c => c.textContent).join(''); });
check('pop-up calendar headers: M T W T F S S', heads2 === 'MTWTFSS', heads2);
const al = await page.evaluate(() => { const cells = [...document.querySelectorAll('button[data-k]')]; const hdr = [...cells[0].parentElement.previousElementSibling.children]; const cx = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  const bad = cells.filter(c => { const [y, m, d] = c.dataset.k.split('-').map(Number); return Math.abs(cx(c) - cx(hdr[(new Date(y, m - 1, d).getDay() + 6) % 7])) > 6; }); return bad.length; });
check('every day in the pop-up is under its real weekday', al === 0, String(al));
await page.keyboard.press('Escape'); await page.mouse.click(5, 5);

console.log('--- Journal date picker');
await nav('Journal'); await page.waitForSelector('.journal-switch');
const jb = page.locator('button:has-text("This week"), button:has-text("Today")').filter({ has: page.locator('svg') }).first();
await jb.click().catch(() => {});
const jh = await page.evaluate(() => { const t = [...document.querySelectorAll('div')].filter(d => d.children.length === 7 && [...d.children].every(c => c.textContent.length === 1 && /[MTWFS]/.test(c.textContent))); return t.map(d => [...d.children].map(c => c.textContent).join('')); });
check('journal calendar headers: M T W T F S S', jh.length > 0 && jh.every(x => x === 'MTWTFSS'), JSON.stringify(jh));

console.log('--- weekday pickers and labels');
await nav('Calendar'); await page.waitForSelector('.cal-cell');
await page.click('button:has-text("+ Add meeting")');
await page.waitForSelector('form');
await page.click('form button:text-is("Weekly")');
const dayBtns = await page.$$eval('form div:has(> button[type="button"]) > button[type="button"]', bs => bs.map(b => b.textContent.trim()).filter(t => t.length === 1).join(''));
check('"Repeats on" buttons run M T W T F S S', /MTWTFSS/.test(dayBtns), dayBtns);
await page.keyboard.press('Escape'); await page.click('.modal-bg', { position: { x: 5, y: 5 } }).catch(() => {});
check('a meeting repeating Sun, Mon, Wed is labelled Monday-first', await page.evaluate(() => recurLabel({ recurrence: 'weekly', recurrenceDays: [0, 1, 3] })) === 'Mon, Wed, Sun');
const noMutate = await page.evaluate(() => { const m = { recurrence: 'weekly', recurrenceDays: [3, 0, 1] }; recurLabel(m); return m.recurrenceDays.join(); });
check('labelling no longer reorders the saved days', noMutate === '3,0,1', noMutate);

console.log('--- no native date boxes left');
let native = 0;
for (const v of ['Today', 'Notes', 'Journal', 'Work log', 'Tasks', 'Calendar', 'Student']) { await nav(v); await page.waitForTimeout(150); native += await page.$$eval('input[type="date"]', e => e.length); }
await nav('Student'); await page.click('.cafe-course:has-text("Course")'); await page.waitForSelector('.lesson-title');
native += await page.$$eval('input[type="date"]', e => e.length);
await page.click('.lesson-title:has-text("Lesson")'); native += await page.$$eval('input[type="date"]', e => e.length); await page.keyboard.press('Escape');
await page.click('button:has-text("Edit")'); await page.waitForSelector('.modal'); native += await page.$$eval('input[type="date"]', e => e.length);
check('no native date inputs on any page or form (they ignore the Monday setting)', native === 0, String(native));
check('course form dates use the app picker', !!(await page.$('.modal button[aria-label^="Start date"]')) && !!(await page.$('.modal button[aria-label^="Expected end date"]')));
check('no page errors', !errors.length, errors.join('|'));
await ctx.close(); await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
