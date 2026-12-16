/* Paths: a big "path" holds several courses, each a full course of its own
   (modules → lessons). The hub shows the path as one card adding up what's
   inside; the path page lists its courses above modules; courses can be
   added, moved in, reordered and taken out; deleting a path keeps them. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const L = (id, done) => ({ id, title: 'Lesson ' + id, done });
const C = (id, title, extra = {}) => ({ id, emoji: '📚', title, startDate: key(-5), endDate: key(120), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], ui: { view: 'student' },
  studyLog: { [key(0)]: { secs: 3600, sessions: 2, byCourse: { py1: 3600 } } },
  courses: [
    C('path', 'Python for Programmers (path)', { kind: 'path', platform: 'Educative', color: 'teal' }),
    C('py1', 'Python Basics', { pathId: 'path', pathOrder: 0, modules: [{ id: 'm1', title: 'Intro', lessons: [L('a', true), L('b', true), L('c', false), L('d', false)] }],
      assignments: [{ id: 'as1', title: 'Basics quiz', due: key(2), done: false }] }),
    C('py2', 'Python OOP', { pathId: 'path', pathOrder: 1 }),
    C('solo', 'Bash Shell', { startDate: key(5) }),
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const hubTitles = () => page.$$eval('.cafe-course', cs => cs.map(c => c.querySelector('div[style*="Fraunces"]')?.textContent || ''));
const rows = () => page.$$eval('.path-row .path-title', r => r.map(x => x.textContent));

console.log('--- the hub');
let t = await hubTitles();
check('the path is one card; its courses aren\'t listed on their own', t.some(x => /Python for Programmers/.test(x)) && !t.some(x => /Python Basics|Python OOP/.test(x)), t.join(' | '));
const card = await page.textContent('.cafe-course:has-text("Python for Programmers")');
check('the path card adds up lessons inside (2/4) and focus time (1h)', /2\/4/.test(card) && /1h/.test(card), card);
check('assignments from courses inside still show in Up next', /Basics quiz/.test(await page.textContent('.cafe-board')));

console.log('--- the path page');
await page.click('.cafe-course:has-text("Python for Programmers")');
await page.waitForSelector('.path-courses');
check('"Courses in this path" sits above the modules', await page.evaluate(() => { const p = document.querySelector('.path-courses'); const m = [...document.querySelectorAll('div')].find(d => /^Modules & Lessons/.test(d.textContent.trim()) && d.children.length === 0); return !!p && !!m && (p.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING); }));
check('lists its courses in order with progress', (await rows()).join('|') === 'Python Basics|Python OOP' && /50%.*2\/4 lessons/.test(await page.textContent('.path-row:has-text("Python Basics")')));
await page.click('button[aria-label="Move Python OOP earlier"]'); await page.waitForTimeout(150);
check('reorder courses', (await rows()).join('|') === 'Python OOP|Python Basics');
await page.click('.path-row:has-text("Python Basics") .path-main');
await page.waitForTimeout(200);
check('a course in a path opens with a way back to the path', /Python for Programmers/.test(await page.textContent('.cafe-sheet button:first-child')));
await page.click('.cafe-sheet button:first-child'); await page.waitForSelector('.path-courses');
check('…back to the path', true);

console.log('--- adding courses');
await page.click('.path-courses button:has-text("+ Add course")');
check('form says it\'s a course in the path, no type choice', /New course in “Python for Programmers \(path\)”/.test(await page.textContent('.modal')) && !(await page.$('.modal [aria-label="Type"]')));
await page.fill('input[placeholder="Course title *"]', 'Python Data');
await page.click('.modal button:has-text("Add course")'); await page.waitForTimeout(250);
check('the new course opens ready for modules', !!(await page.$('input[aria-label="New module"]')) && /Python Data/.test(await page.textContent('.main')));
let s = await st();
check('it belongs to the path, last', s.courses.find(c => c.title === 'Python Data')?.pathId === 'path' && s.courses.find(c => c.title === 'Python Data').pathOrder === 2);
await page.click('.cafe-sheet button:first-child'); await page.waitForSelector('.path-courses');
await page.selectOption('select[aria-label="Move an existing course into this path"]', 'solo'); await page.waitForTimeout(150);
check('move an existing course in', (await rows()).includes('Bash Shell'));
await page.click('button[aria-label="Take Python OOP out of this path"]'); await page.waitForTimeout(150);
check('take one out', !(await rows()).includes('Python OOP'));
await page.click('.cafe-sheet button:first-child'); await page.waitForTimeout(200);
t = await hubTitles();
check('on the hub: moved-in course gone, taken-out course back', !t.some(x => /Bash Shell/.test(x)) && t.some(x => /Python OOP/.test(x)), t.join(' | '));

console.log('--- a new path, and deleting one');
await page.click('button:has-text("Add course")');
await page.click('.modal [role="radio"]:has-text("Path")');
await page.fill('input[placeholder="Course title *"]', 'Golang path');
await page.click('.modal button:has-text("Add course")'); await page.waitForTimeout(250);
check('a new path opens on its courses (not the module box)', !!(await page.$('.path-courses')) && !(await page.$('input[aria-label="New module"]')));
check('…and suggests adding courses', /No courses yet/.test(await page.textContent('.path-courses')));
await page.click('.cafe-sheet button:first-child'); await page.waitForTimeout(150);
await page.click('.cafe-course:has-text("Python for Programmers")'); await page.waitForSelector('.path-courses');
page.once('dialog', d => { check('deleting a path says its courses stay', /3 courses stay/.test(d.message()), d.message()); d.accept(); });
await page.click('.cafe-sheet button:has-text("Delete")'); await page.waitForTimeout(250);
s = await st();
check('its courses are kept, moved back out', !s.courses.some(c => c.id === 'path') && ['py1', 'solo'].every(id => s.courses.find(c => c.id === id)?.pathId === null));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
