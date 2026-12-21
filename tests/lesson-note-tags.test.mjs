/* Notes made from a lesson are tagged with its course and module; lesson notes
   made before this get the tags once (a tag removed later stays removed). */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const seed = { journal: [], folders: [], tags: ['#work'], meetings: [], tasks: [], worklog: [],
  notes: [{ id: 'old', emoji: '📝', title: 'Old lesson note', body: 'x', tags: ['#exam'], links: [], images: [], files: [], courseId: 'c1', lessonId: 'l2', created: 1, updated: 1 },
          { id: 'plain', emoji: '📝', title: 'Plain note', body: 'x', tags: [], links: [], images: [], files: [], created: 1, updated: 1 }],
  courses: [{ id: 'c1', emoji: '📚', title: 'Learn Git: The Hard Way!', startDate: key(-5), endDate: key(30), status: 'active', color: 'blue', assignments: [], notes: '', created: 1, updated: 1,
    modules: [{ id: 'm1', title: 'Getting started', lessons: [{ id: 'l1', title: 'What is source control?', done: false }] },
              { id: 'm2', title: 'Branching & merging', lessons: [{ id: 'l2', title: 'Rebase vs merge', done: false }] }] }],
  ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course'); await page.waitForTimeout(300);
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
let s = await st();
const old = s.notes.find(n => n.id === 'old');
check('an existing lesson note gets its course and module tags', JSON.stringify(old.tags) === JSON.stringify(['#exam', '#Learn-Git-The-Hard-Way', '#Branching-and-merging']), JSON.stringify(old.tags));
check('…once (marked)', old.autoTagged === true);
check('other notes untouched', !s.notes.find(n => n.id === 'plain').autoTagged && s.notes.find(n => n.id === 'plain').tags.length === 0);
check('the tags join your tag list', ['#Learn-Git-The-Hard-Way', '#Branching-and-merging'].every(t => s.tags.includes(t)));
/* remove one: it stays removed after a reload */
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.notes = s.notes.map(n => n.id === 'old' ? { ...n, tags: n.tags.filter(t => t !== '#Branching-and-merging') } : n); localStorage.setItem('folio_v1', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('.cafe-course'); await page.waitForTimeout(300);
check('a tag you remove stays removed', !(await st()).notes.find(n => n.id === 'old').tags.includes('#Branching-and-merging'));

console.log('--- a new note from a lesson');
await page.click('.cafe-course:has-text("Learn Git")');
await page.waitForSelector('text=What is source control?');
await page.click('text=What is source control?');
await page.waitForSelector('.modal');
await page.click('.modal button:has-text("note")');
await page.waitForTimeout(300);
s = await st();
const n = s.notes.find(x => x.lessonId === 'l1');
check('the new lesson note is tagged with its course and module', n && JSON.stringify(n.tags) === JSON.stringify(['#Learn-Git-The-Hard-Way', '#Getting-started']), JSON.stringify(n && n.tags));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
