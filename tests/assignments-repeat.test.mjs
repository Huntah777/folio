import { pickDate, dateValue } from './lib/datehelp.mjs';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], flashcards: [],
  courses: [{ id: 'c4', emoji: '📚', title: 'Four week course', startDate: key(-2), endDate: key(25), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 }],
  ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + '');
await page.waitForSelector('.cafe-course');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
await page.click('.cafe-course:has-text("Four week course")');
await page.click('button:has-text("+ Add") >> nth=0');
await page.fill('input[placeholder="Assignment title *"]', 'Weekly reflection');
await page.selectOption('select[aria-label="Repeat"]', 'weekly');
check('weekly defaults the first due date to the end of week 1', await dateValue(page, 'Due date') === key(4));
const prev = await page.textContent('[aria-live="polite"]:has-text("assignment")');
check('preview: 4 assignments until the course ends', /^4 assignments/.test(prev.trim()) && /until the course ends/.test(prev), prev);
await page.click('button:has-text("Add series")');
let s = await st();
const as = s.courses[0].assignments;
check('four separate assignments created', as.length === 4 && as.map(a => a.title).join('|') === 'Weekly reflection · Week 1|Weekly reflection · Week 2|Weekly reflection · Week 3|Weekly reflection · Week 4', as.map(a => a.title).join('|'));
check('one week apart, last before course end', as.map(a => a.due).join() === [key(4), key(11), key(18), key(25)].join(), as.map(a => a.due).join());
check('only the next one shows, with "+3 more"', (await page.$$('text=/Weekly reflection · Week/')).length === 1 && !!(await page.$('button:has-text("+3 more")')));
await page.click('button:has-text("+3 more")');
check('expanding shows all four', (await page.$$('text=/Weekly reflection · Week/')).length === 4);
await page.click('button:has-text("Show next only")');
await page.click('[aria-label="Mark Weekly reflection · Week 1 done"]');
check('ticking week 1 moves on to week 2', !!(await page.$('text=Weekly reflection · Week 2')) && !!(await page.$('button:has-text("+2 more")')));
s = await st();
check('each occurrence has its own done state', s.courses[0].assignments.filter(a => a.done).length === 1);
// count-based monthly
await page.click('button:has-text("+ Add") >> nth=0');
await page.fill('input[placeholder="Assignment title *"]', 'Quiz');
await pickDate(page, 'Due date', key(1));
await page.selectOption('select[aria-label="Repeat"]', 'monthly');
await page.selectOption('select[aria-label="Repeat until"]', 'count');
await page.fill('input[aria-label="Times"]', '3');
await page.click('button:has-text("Add series")');
s = await st();
check('"number of times" repeats exactly that many', s.courses[0].assignments.filter(a => a.seriesTitle === 'Quiz').length === 3);
// delete series
await page.click('button[aria-label="Delete Weekly reflection · Week 2"]');
await page.click('button:has-text("Delete all 3 upcoming")');
s = await st();
check('delete all upcoming in a series keeps completed ones', s.courses[0].assignments.filter(a => a.seriesTitle === 'Weekly reflection').length === 1 && s.courses[0].assignments.find(a => a.seriesTitle === 'Weekly reflection').done);
await page.click('button[aria-label="Delete Quiz · Month 1"]');
await page.click('button:has-text("Delete this one")');
s = await st();
check('delete just one occurrence', s.courses[0].assignments.filter(a => a.seriesTitle === 'Quiz').length === 2);
// specific days: Mon / Wed / Fri until the course ends
await page.click('button:has-text("+ Add") >> nth=0');
await page.fill('input[placeholder="Assignment title *"]', 'Practice');
await page.selectOption('select[aria-label="Repeat"]', 'days');
check('starts from today when the course is underway', await dateValue(page, 'Due date') === key(0));
const today = new Date().getDay();
for (const [d, lab] of [[1,'Mon'],[3,'Wed'],[5,'Fri'],[0,'Sun'],[2,'Tue'],[4,'Thu'],[6,'Sat']]) {
  const want = [1,3,5].includes(d);
  const on = await page.getAttribute(`.weekday-btn:text-is("${lab}")`, 'aria-pressed') === 'true';
  if (on !== want) await page.click(`.weekday-btn:text-is("${lab}")`);
}
const pressed = await page.$$eval('.weekday-btn[aria-pressed="true"]', bs => bs.map(b => b.textContent).join());
check('pick specific days', pressed === 'Mon,Wed,Fri', pressed);
await page.click('button:has-text("Add series")');
s = await st();
const pr = s.courses[0].assignments.filter(a => a.seriesTitle === 'Practice');
const days = new Set(pr.map(a => { const [y,m,d] = a.due.split('-').map(Number); return new Date(y, m-1, d).getDay(); }));
let expect = 0; for (let k = 0; k <= 25; k++) { const d = new Date(); d.setDate(d.getDate() + k); if ([1,3,5].includes(d.getDay())) expect++; }
check('one per chosen weekday until the course ends', pr.length === expect && [...days].every(d => [1,3,5].includes(d)) && pr.every(a => a.due >= key(0) && a.due <= key(25)), `${pr.length} vs ${expect}`);
check('occurrences are titled by their date', /^Practice · (Mon|Wed|Fri) \d+ \w+$/.test(pr[0].title), pr[0].title);
// single still works
await page.click('button:has-text("+ Add") >> nth=0');
await page.fill('input[placeholder="Assignment title *"]', 'Final essay');
await pickDate(page, 'Due date', key(20));
await page.click('.card button:has-text("Save")');
s = await st();
check('non-repeating assignment unchanged', !!s.courses[0].assignments.find(a => a.title === 'Final essay' && !a.seriesId));
await page.click('.sidebar .nav-item:has-text("Calendar")');
await page.waitForTimeout(300);
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
