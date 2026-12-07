import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const C = (id, title, s, e, color, extra = {}) => ({ id, emoji: '📚', title, startDate: key(s), endDate: key(e), status: 'active', color, modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], flashcards: [],
  courses: [C('a', 'Algorithms', -5, 10, 'blue'), C('b', 'Biology', -5, 40, 'green'), C('c', 'Chemistry', -5, 60, 'orange'), C('d', 'Drawing', 5, 30, 'pink')],
  studyLog: { [key(-20)]: { secs: 7200, sessions: 2, byCourse: { b: 7200 } }, [key(-1)]: { secs: 5400, sessions: 2, byCourse: { b: 1800, a: 3600 } } },
  ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + '');
await page.waitForSelector('.cafe-bookshelf');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const books = () => page.$$eval('.cafe-book', els => els.map(e => e.querySelector('div[style*="Fraunces"]').textContent));
check('courses underway sit on their own shelf', (await books()).join() === 'Algorithms,Biology,Chemistry', (await books()).join());
check('not-started course stays on the desk', !!(await page.$('text=On the desk — coming up & on hold')) && !!(await page.$('.cafe-course:not(.cafe-book):has-text("Drawing")')));
check('stat counts courses underway (3), not the desk backlog', /^3\s*Underway$/i.test((await page.textContent('.cafe-stat:has-text("Underway")')).trim().replace(/\s+/g,' ')), await page.textContent('.cafe-stats'));
check('books are numbered by importance', (await page.$$eval('.cafe-book-rank', e => e.map(x => x.textContent))).join() === 'No. 1,No. 2,No. 3');
const bio = await page.textContent('.cafe-book:has-text("Biology") .course-focus');
check('focus time: total and this week', /2h 30m.*focus.*30m.*this week/.test(bio), bio);
const alg = await page.textContent('.cafe-book:has-text("Algorithms") .course-focus');
check('focus time on another course', /1h.*focus.*1h.*this week/.test(alg), alg);
check('no-time course says so', /No focus time yet/.test(await page.textContent('.cafe-book:has-text("Chemistry") .course-focus')));
check('desk cards show focus time too', /No focus time yet/.test(await page.textContent('.cafe-course:not(.cafe-book):has-text("Drawing")')));
await page.click('button[aria-label="Move Chemistry up in importance"]');
check('‹ moves a course up', (await books()).join() === 'Algorithms,Chemistry,Biology');
let s = await st();
check('order is saved with the courses (syncs)', s.courses.find(c => c.id === 'c').importance === 1 && s.courses.find(c => c.id === 'b').importance === 2 && s.courses.find(c => c.id === 'c').updated > 1);
await page.dragAndDrop('.cafe-book:has-text("Biology")', '.cafe-book:has-text("Algorithms")');
check('drag and drop reorders', (await books()).join() === 'Biology,Algorithms,Chemistry', (await books()).join());
check('first move button disabled on No. 1', await page.$eval('button[aria-label="Move Biology up in importance"]', b => b.disabled));
await page.click('.cafe-book-move >> nth=0');
check('tapping the reorder bar does not open the course', !!(await page.$('.cafe-bookshelf')));
await page.click('.cafe-book:has-text("Chemistry") div[style*="Fraunces"]');
check('clicking a book opens the course', !!(await page.$('text=Modules & Lessons')));
await page.reload(); await page.waitForSelector('.cafe-bookshelf');
check('order survives a reload', (await books()).join() === 'Biology,Algorithms,Chemistry');
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await page.screenshot({ path: OUTDIR + '/shelf-desktop.png' });
await ctx.close();
// one course underway: no shelf
{
  const c2 = await b.newContext({ serviceWorkers: 'block' }); const pg = await c2.newPage();
  await c2.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, { ...seed, courses: [seed.courses[0], seed.courses[3]] });
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-course');
  check('even one course underway goes on the shelf, off the desk', (await pg.$$('.cafe-book')).length === 1 && !(await pg.$('.cafe-course:not(.cafe-book):has-text("Algorithms")')) && !!(await pg.$('.cafe-course:not(.cafe-book):has-text("Drawing")')));
  check('a lone book has no reorder controls', !(await pg.$('.cafe-book-move')) && !(await pg.$('.cafe-book-rank')));
  await c2.close();
}
for (const vp of [{ width: 402, height: 874 }, { width: 440, height: 956 }]) {
  const c3 = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-bookshelf');
  await pg.$eval('.cafe-bookshelf', e => e.scrollIntoView());
  const r = await pg.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth, shelfW: document.querySelector('.cafe-bookshelf').getBoundingClientRect().right, scrolls: document.querySelector('.cafe-bookshelf').scrollWidth > document.querySelector('.cafe-bookshelf').clientWidth }));
  check(`phone ${vp.width}: shelf scrolls sideways, page doesn't`, r.sw <= r.w && r.shelfW <= r.w + 1 && r.scrolls, JSON.stringify(r));
  await pg.click('button[aria-label="Move Biology up in importance"]');
  const order = await pg.$$eval('.cafe-book', els => els.map(e => e.querySelector('div[style*="Fraunces"]').textContent).join());
  check(`phone ${vp.width}: ‹ › reorder works by touch`, order === 'Biology,Algorithms,Chemistry', order);
  await pg.waitForTimeout(700);
  const vis = await pg.$eval('[data-book="b"]', e => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; });
  check(`phone ${vp.width}: moved book stays in view`, vis);
  if (vp.width === 402) await pg.screenshot({ path: OUTDIR + '/shelf-phone.png' });
  await c3.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
