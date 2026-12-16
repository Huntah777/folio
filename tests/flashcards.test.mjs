import { pathToFileURL } from 'node:url';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (label, ok, detail) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (!ok && detail ? `  (${detail})` : '')); };
const { mergeState } = await import(fileUrl('functions/api/state.js'));
const NOW = Date.now(), DAY = 86400e3;
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

console.log('--- server merge');
{
  const a = { flashcards: [{ id: 'f1', updated: NOW - 10, srs: null }, { id: 'f2', updated: NOW - 10 }], flashcardsDeleted: [] };
  const b = { flashcards: [{ id: 'f1', updated: NOW, srs: { due: NOW + DAY } }], flashcardsDeleted: [{ id: 'f2', deletedAt: NOW }] };
  const out = mergeState(a, b, NOW);
  check('reviews merge per card; deletes stick', out.flashcards.length === 1 && out.flashcards[0].srs?.due === NOW + DAY && out.flashcardsDeleted.length === 1);
}

const course = (id, title, startOff, endOff, status = 'active', extra = {}) => ({ id, emoji: '📚', title, startDate: key(startOff), endDate: key(endOff), status, color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const seed = {
  notes: [], tasks: [], meetings: [], journal: [], folders: [], tags: [],
  courses: [
    course('late', 'Late course', -40, -2),
    course('soon', 'Soon course', 5, 30),
    course('paused', 'Paused course', -5, 3, 'paused'),
    course('bio', 'Biology', -10, 60, 'active', {
      modules: [{ id: 'm1', title: 'Cells', lessons: [
        { id: 'l1', title: 'Mitochondria', done: false },
        { id: 'l2', title: 'Membranes', done: true, doneAt: NOW - DAY, revisions: 0 },
        { id: 'l3', title: 'Old lesson', done: true },
      ] }],
      assignments: [{ id: 'a1', title: 'Essay', due: key(2), done: false }],
    }),
    course('far', 'Far course', -3, 200),
  ],
  coursesDeleted: [],
  flashcards: [{ id: 'old1', courseId: 'bio', lessonId: '', type: 'basic', front: 'Old Q', back: 'Old A', created: 1, updated: 1,
    srs: { due: NOW + 3 * DAY, stability: 5, difficulty: 5, elapsed_days: 0, scheduled_days: 3, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: NOW - DAY } }],
  flashcardsDeleted: [],
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => {
  window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective));
  if (sessionStorage.getItem('seeded')) return;
  localStorage.setItem('folio_v1', JSON.stringify({ ...s, ui: { view: 'student' } }));
  localStorage.setItem('folio_theme', 'cafe'); localStorage.setItem('folio_theme_cafe_intro', '1');
  sessionStorage.setItem('seeded', '1');
}, seed);
await page.goto(BASE + '');
await page.waitForSelector('text=On the desk', { timeout: 30000 });
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));

const order = await page.$$eval('.cafe-course', els => els.map(e => e.querySelector('div[style*="Fraunces"]').textContent));
/* shelf (underway) first; the desk then goes by days left: past due (-2d), paused (3d), not started (30d) */
check('underway on the shelf first, then the desk by days left', JSON.stringify(order) === JSON.stringify(['Biology', 'Far course', 'Late course', 'Paused course', 'Soon course']), JSON.stringify(order));
check('FSRS loaded', await page.evaluate(() => typeof FSRS === 'object' && !!fsrsEngine()));

// automatic revision dates
const keys = await page.evaluate(() => {
  const k = (doneOff, end) => lessonRevisionKey({ done: true, doneAt: Date.now() - doneOff * 86400000, revisions: 2 }, { endDate: end });
  const add = n => { const d = new Date(); d.setDate(d.getDate() + n); return fmtKey(d); };
  return { normal: k(0, null), squeezed: k(0, add(4)), expect7: add(7), expect2: add(2),
    legacy: [0, 1, 2, 3].map(i => lessonRevisionKey({ done: true }, null, i)), add1: add(1), add2: add(2) };
});
check('revision intervals expand (3rd revision is 7 days later)', keys.normal === keys.expect7, JSON.stringify(keys));
check('revision is pulled in before the course end date', keys.squeezed === keys.expect2, keys.squeezed);
check('old completed lessons are spread out, 3 a day', keys.legacy.join() === [keys.add1, keys.add1, keys.add1, keys.add2].join(), keys.legacy.join());

// board
const board = await page.textContent('.cafe-board');
check('Student Hub chalkboard has a Revision section', /Revision/.test(board));
await page.click('.cafe-course:has-text("Biology")');
await page.click('button[aria-label="Flashcards for Mitochondria"]');
await page.fill('textarea[aria-label="Question"]', 'What makes ATP?');
await page.fill('textarea[aria-label="Answer"]', 'The mitochondria');
await page.click('.modal button:has-text("Add card")');
await page.click('.modal button:has-text("Fill in the blanks")');
await page.fill('textarea[aria-label="Sentence with blanks"]', 'The mitochondria is the powerhouse of the cell');
await page.evaluate(() => { const t = document.querySelector('textarea[aria-label="Sentence with blanks"]'); const i = t.value.indexOf('powerhouse'); t.focus(); t.setSelectionRange(i, i + 10); });
await page.click('.modal button:has-text("Make blank")');
check('Make blank wraps the selection', await page.inputValue('textarea[aria-label="Sentence with blanks"]') === 'The mitochondria is the {{powerhouse}} of the cell');
await page.click('.modal button:has-text("Add card")');
let s = await st();
check('two lesson cards saved', s.flashcards.filter(c => c.lessonId === 'l1').length === 2 && s.flashcards.some(c => c.type === 'cloze' && c.text.includes('{{powerhouse}}')));
await page.click('.modal button:has-text("Review all")');
await page.waitForSelector('.fc-session');
// first card due order: both new, created order
const isBasic = !!(await page.$('input[aria-label="Your answer"]'));
const doBasic = async () => {
  await page.fill('input[aria-label="Your answer"]', 'the mitochondria!');
  await page.keyboard.press('Enter');
  check('typed answer graded correct; Good suggested', !!(await page.$('.fc-rate.suggested:has-text("Good")')));
  await page.click('.fc-rate:has-text("Good")');
};
const doCloze = async () => {
  await page.fill('input[aria-label="Blank 1"]', 'battery');
  await page.click('.fc-session button:has-text("Check")');
  check('wrong blank is marked and answer shown', !!(await page.$('.fc-blank.wrong')) && !!(await page.$('.fc-face >> text=powerhouse')));
  check('Again suggested for a miss', !!(await page.$('.fc-rate.suggested:has-text("Again")')));
  await page.click('.fc-rate:has-text("Again")');
};
if (isBasic) { await doBasic(); await doCloze(); } else { await doCloze(); await doBasic(); }
check('missed card comes back in the same sitting', !!(await page.$('input[aria-label="Blank 1"]')) || !!(await page.$('input[aria-label="Your answer"]')));
s = await st();
const basic = s.flashcards.find(c => c.lessonId === 'l1' && c.type === 'basic');
check('rating schedules the card with FSRS (srs saved, due later)', basic.srs && basic.srs.due > Date.now() && basic.srs.reps === 1, JSON.stringify(basic.srs));
for (let n = 0; n < 8 && !(await page.$('text=Nicely done')); n++) {
  if (await page.$('input[aria-label="Blank 1"]')) { await page.fill('input[aria-label="Blank 1"]', 'powerhouse'); await page.keyboard.press('Enter'); }
  else { await page.fill('input[aria-label="Your answer"]', 'mitochondria'); await page.keyboard.press('Enter'); }
  await page.keyboard.press('4');
}
await page.waitForSelector('text=Nicely done');
check('session completes with a summary', true);
await page.click('.fc-session button:has-text("Done")');

check('course has a Flashcards & revision panel', !!(await page.$('.fc-course-card')));
check('Membranes is due for revision today in the course panel', !!(await page.$('.fc-course-card >> text=Revise: Membranes')));
await page.click('.fc-course-card button:has-text("Mark revised")');
s = await st();
const mem = s.courses.find(c => c.id === 'bio').modules[0].lessons.find(l => l.id === 'l2');
check('marking revised moves it to the next interval', mem.revisions === 1 && mem.lastRevised > 0);
await page.click('button[aria-label="Tick Mitochondria"]');
s = await st();
const mito = s.courses.find(c => c.id === 'bio').modules[0].lessons.find(l => l.id === 'l1');
check('ticking a lesson done stamps doneAt (starts revision schedule)', mito.done && mito.doneAt > 0);

// Today board → revise
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('folio_v1'));
  s.flashcards.forEach(c => { if (c.srs) c.srs.due = Date.now() - 1000; });
  localStorage.setItem('folio_v1', JSON.stringify({ ...s, ui: { ...s.ui, view: 'today' } }));
});
await page.reload();
await page.waitForSelector('.cafe-board');
check('Today chalkboard lists revision', !!(await page.$('.cafe-board >> text=Revise Biology')));
await page.click('.cafe-board >> text=Revise Biology');
await page.waitForSelector('.fc-session', { timeout: 5000 }).catch(() => {});
check('clicking it opens a whole-course session in the Student Hub', !!(await page.$('.fc-session')) && /Biology/.test(await page.textContent('.fc-session')));
await page.keyboard.press('Escape');

// calendar
await go(page, 'Calendar');
await page.click('.cal-views button:has-text("Month")');
await page.waitForTimeout(300);
check('calendar marks revision on today', !!(await page.$('.cal-cell.today .cal-chip.rev')));
check('calendar day panel lists study items', !!(await page.$('.cal-study-row:has-text("Revise Biology")')));
await page.click(`.cal-cell:has(div:text-is("${new Date(Date.now() + 2 * DAY).getDate()}"))`).catch(() => {});
check('assignment shows on its due day', new Date(Date.now() + 2 * DAY).getMonth() !== new Date().getMonth() || !!(await page.$('.cal-study-row:has-text("Essay")')));

check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && errors.length === 0, errors.join(' | '));
await ctx.close();

// phone: session fits
for (const vp of [{ width: 402, height: 874 }, { width: 440, height: 956 }]) {
  const c2 = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const pg = await c2.newPage();
  await c2.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify({ ...s, ui: { view: 'student' } })); localStorage.setItem('folio_theme_cafe_intro', '1'); }, {
    ...seed, flashcards: [{ id: 'z', courseId: 'bio', lessonId: 'l1', type: 'cloze', text: 'A fairly long sentence about the {{endoplasmic reticulum}} and also the {{golgi apparatus}} which packages proteins', back: '', created: 1, updated: 1, srs: null }] });
  await pg.goto(BASE + '');
  await pg.waitForSelector('.cafe-course');
  await pg.click('.cafe-course:has-text("Biology")');
  await pg.click('.fc-course-card button:has-text("Study course")');
  await pg.waitForSelector('.fc-session');
  await pg.click('.fc-session button:has-text("Check")');
  const r = await pg.evaluate(() => {
    const m = document.querySelector('.fc-session').getBoundingClientRect();
    const over = [...document.querySelectorAll('.fc-session *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 0.5 || b.left < -0.5); }).length;
    return { m: [m.left, m.right, m.top, m.bottom], over, w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth };
  });
  check(`session fits ${vp.width}×${vp.height}`, r.over === 0 && r.m[1] <= r.w && r.m[3] <= r.h && r.sw <= r.w, JSON.stringify(r));
  await pg.screenshot({ path: `${OUTDIR}/fc-${vp.width}.png` });
  await c2.close();
}
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
