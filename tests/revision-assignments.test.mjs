/* Revision shows up as assignments on its own: each done lesson's next
   revision on the day it's due (with "Revision n of 5"), and the course's
   flashcards on their next review — sorted in with the real assignments.
   Ticking one marks it revised and the next revision takes its place.
   Clock pinned to Mon 21 Dec 2026, 5pm. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const T = s => new Date(s).getTime();
const course = { id: 'git', emoji: '📚', title: 'Learn Git', startDate: '2026-12-01', endDate: '2027-03-01', status: 'active', color: 'blue',
  modules: [
    { id: 'm1', title: 'Introduction to Git', lessons: [
      { id: 'l1', title: 'What is Source Control?', done: true, doneAt: T('2026-12-20T10:00:00'), revisions: 0 },
      { id: 'l2', title: 'Installing Git', done: true, doneAt: T('2026-12-15T10:00:00'), revisions: 1, lastRevised: T('2026-12-20T10:00:00') },
      { id: 'l3', title: 'Git config', done: true, doneAt: T('2026-12-01T10:00:00'), revisions: 3, lastRevised: T('2026-12-15T10:00:00') },
    ] },
    { id: 'm2', title: 'Git basics', lessons: [
      { id: 'l4', title: 'Committing Changes', done: false },
      { id: 'l5', title: 'Staging', done: true, doneAt: T('2026-12-18T10:00:00'), revisions: 0 },
    ] },
  ],
  assignments: [{ id: 'a1', title: 'Write up a git cheat sheet', due: '2026-12-22', done: false }], notes: '', created: 1, updated: 1 };
const cards = [{ id: 'c1', courseId: 'git', lessonId: 'l5', type: 'basic', front: 'git add?', back: 'stages', created: 1, updated: 1, srs: { due: T('2026-12-24T09:00:00'), stability: 3, difficulty: 5, reps: 1, lapses: 0, state: 2, last: T('2026-12-20T09:00:00') } }];
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [], flashcards: cards, ui: { view: 'student' }, courses: [course] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.clock.install({ time: new Date('2026-12-21T17:00:00') });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-course', { timeout: 30000 });
await page.click('.cafe-course:has-text("Learn Git")');
await page.waitForSelector('.assign-title');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
/* the Assignments column's rows, in order */
const rows = () => page.$$eval('.assign-title', els => els.filter(e => !e.classList.contains('done')).map(e => {
  const card = e.closest('.card'); return card.textContent.replace(/\s+/g, ' ').trim();
}));
let r = await rows();
console.log(r.join('\n'));
check('today\'s revision comes first, marked Today', /^Revise: What is Source Control\? ?Today ?Revision 1 of 5 ?Introduction to Git/.test(r[0] || ''), r[0]);
check('the real assignment is in date order (Tue 22 Dec)', /^Write up a git cheat sheet/.test(r[1] || '') && /22 Dec/.test(r[1]), r[1]);
check('next: Installing Git, 2nd revision on Wed 23 Dec', /^Revise: Installing Git.*Wed, 23 Dec 2026.*Revision 2 of 5/.test(r[2] || ''), r[2]);
check('flashcards on their next review (Thu 24 Dec)', /^◆?Review flashcards \(1 card\).*Thu, 24 Dec/.test(r[3] || ''), r[3]);
check('a lesson revised through its cards isn\'t listed twice', !r.some(x => /Revise: Staging/.test(x)));
check('a lesson not done yet has no revision', !r.some(x => /Committing/.test(x)));
check('revisions more than a week out wait behind "show"', !r.some(x => /Git config/.test(x)) && !!(await page.$('button:has-text("+1 revision later — show")')));
await page.click('button:has-text("+1 revision later — show")');
r = await rows();
check('…and show when asked (Git config, 4th revision on 29 Dec)', r.some(x => /^Revise: Git config.*29 Dec.*Revision 4 of 5/.test(x)), r.join(' | '));
check('"No upcoming assignments" isn\'t shown', !(await page.$('text=No upcoming assignments')));

await page.locator('.assign-rev').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: OUTDIR + '/revision-assignments.png' });
console.log('--- a revision opens its lesson');
await page.click('button[aria-label="Open Installing Git"]');
await page.waitForSelector('input[aria-label="Lesson title"]');
check('clicking a revision opens that lesson', (await page.inputValue('input[aria-label="Lesson title"]')) === 'Installing Git');
check('…with when its next revision is', /Next revision/.test(await page.textContent('.modal-bg')) && !(await page.$('.lesson-rev-due')));
await page.waitForTimeout(600);
check('…and behind it the lesson is scrolled to in its module, flashed', await page.$eval('[data-lesson="l2"]', el => { const b = el.getBoundingClientRect(); return el.classList.contains('flash') && b.top >= 0 && b.bottom <= innerHeight; }));
await page.mouse.click(4, 4); await page.waitForTimeout(100);
check('the window closes', !(await page.$('input[aria-label="Lesson title"]')));

await page.click('button[aria-label="Open What is Source Control?"]');
await page.waitForSelector('.lesson-rev-due');
check('a revision due today says so in the lesson', /Revision 1 of 5 is due today/.test(await page.textContent('.lesson-rev-due')));
await page.click('.lesson-rev-due button:has-text("Mark revised")');
await page.waitForTimeout(150);
const l1 = (await st()).courses[0].modules[0].lessons[0];
check('"Mark revised" there marks the lesson revised', l1.revisions === 1 && l1.lastRevised > 0);
check('…and the lesson now shows its next revision', !(await page.$('.lesson-rev-due')) && /Next revision/.test(await page.textContent('.modal-bg')));
await page.mouse.click(4, 4); await page.waitForTimeout(100);
r = await rows();
check('…and its next revision takes its place in Assignments (Thu 24 Dec, 2 of 5)', r.some(x => /^Revise: What is Source Control\?.*Thu, 24 Dec.*Revision 2 of 5/.test(x)), r.join(' | '));

await page.click('[aria-label="Mark Installing Git revised"]');
await page.waitForTimeout(150);
const l2 = (await st()).courses[0].modules[0].lessons[1];
check('ticking a revision\'s box marks it revised too', l2.revisions === 2);
r = await rows();
check('…next one a week on (Mon 28 Dec, 3 of 5)', r.some(x => /^Revise: Installing Git.*Mon, 28 Dec.*Revision 3 of 5/.test(x)), r.join(' | '));
check('the summary line in Flashcards & revision still counts', /next:/.test(await page.textContent('.fc-course-card')));
await page.click('.assign-rev button:has-text("Review")');
check('the flashcards row starts a review', !!(await page.waitForSelector('.fc-session', { timeout: 3000 }).catch(() => null)));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
