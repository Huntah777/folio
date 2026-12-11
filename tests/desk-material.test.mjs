/* Desk cards (coming up / on hold) show what the course is — a link (its
   site, opening in a new tab) and/or PDFs — and its description. Bookshelf
   cards (underway) stay compact. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const C = (id, title, extra) => ({ id, emoji: '📚', title, startDate: key(5), endDate: key(60), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], ui: { view: 'student' },
  courses: [
    C('link', 'Link course', { url: 'https://www.educative.io/courses/aws', description: 'Prep for the SAA exam.' }),
    C('pdf', 'PDF course', { files: [{ id: 'f1', key: 'k1', name: 'book.pdf', size: 1 }] }),
    C('both', 'Both course', { url: 'https://manning.com/x', files: [{ id: 'f2', key: 'k2', name: 'a.pdf', size: 1 }, { id: 'f3', key: 'k3', name: 'b.pdf', size: 1 }] }),
    C('bad', 'Unsafe link', { url: 'javascript:alert(1)' }),
    C('shelf', 'Shelf course', { startDate: key(-5), url: 'https://example.com', description: 'not on the shelf card' }),
  ] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-book');
const book = t => `.cafe-course:not(.cafe-book):has-text("${t}")`;
const link = page.locator(`${book('Link course')} a.course-mat-chip.link`);
check('a link course shows its site', (await link.textContent()).trim() === 'educative.io');
check('…which opens in a new tab', (await link.getAttribute('target')) === '_blank' && (await link.getAttribute('href')) === 'https://www.educative.io/courses/aws');
check('and its description', /Prep for the SAA exam\./.test(await page.textContent(book('Link course'))));
check('a PDF course shows PDF', (await page.textContent(`${book('PDF course')} .course-mat-chip.pdf`)).trim() === 'PDF' && !(await page.$(`${book('PDF course')} .course-mat-chip.link`)));
check('both: link and "2 PDFs"', (await page.textContent(`${book('Both course')} .course-mat-chip.link`)).trim() === 'manning.com' && (await page.textContent(`${book('Both course')} .course-mat-chip.pdf`)).trim() === '2 PDFs');
check('an unsafe link isn\'t shown', !(await page.$(`${book('Unsafe link')} .course-mat-chip`)));
check('bookshelf cards stay compact', !(await page.$('.cafe-book .course-mat')) && !(await page.$('.cafe-book .course-desc')));
/* tapping the PDF chip opens the course */
await page.click(`${book('PDF course')} .course-mat-chip.pdf`);
await page.waitForTimeout(250);
check('PDF chip opens the course', /book\.pdf/.test(await page.textContent('.main')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
