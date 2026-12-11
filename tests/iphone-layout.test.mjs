import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
const OUT = OUTDIR;
const PHONES = { 'iphone17': { width: 402, height: 874 }, 'iphone17promax': { width: 440, height: 956 } };
/* every page, plus the states that have their own layout */
const VIEWS = ['today', 'notes', 'notes:open', 'journal', 'work', 'tasks', 'tasks:columns', 'tasks:archive', 'calendar', 'tags', 'folders', 'student', 'student:course', 'ink', 'admin'];
const p2 = n => String(n).padStart(2, '0');
const key = o => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`; };
const now = Date.now();
const data = {
  notes: [{ id: 'n1', emoji: '📖', title: 'Lecture 4 — Neural networks and a long title', body: '# Backprop\n\nText\n\n```python\nloss.backward()\n```', tags: ['#ideas'], links: [], images: [], files: [], created: now, updated: now }],
  tasks: [{ id: 't1', title: 'Finish the gradient descent notebook before the seminar', done: false, priority: 'high', due: key(0), tags: ['#work'], subtasks: [{ id: 's1', title: 'Plot the loss curve', done: false }], created: now, updated: now },
          { id: 't2', title: 'Book a library room', done: false, priority: 'low', due: key(3), tags: [], subtasks: [], created: now, updated: now },
          { id: 'ar1', title: 'Investigate the intermittent payment gateway timeout on staging', done: true, archived: true, priority: 'high', due: key(-9), tags: ['#Dev-Work', '#payments-gateway'], subtasks: [], created: now - 9 * 864e5, updated: now },
          { id: 'ar2', title: 'Old archived thing', done: true, archived: true, priority: 'low', due: '', tags: [], subtasks: [], created: now - 120 * 864e5, updated: now }],
  worklog: [{ id: 'w1', date: key(0), done: [{ id: 'd1', text: 'Reviewed the pull request for the notification service' }], happened: 'Long planning session.', convos: [{ id: 'c1', who: 'Standup (Sam, Priya)', said: 'Release moves to Friday' }], decisions: 'Ship Friday', blockers: '', followups: [{ id: 'f1', text: 'Email Sam' }], tags: ['#work'], created: now, updated: now }],
  flashcards: [{ id: 'k1', courseId: 'c1', lessonId: 'l1', type: 'basic', front: 'What is a gradient?', back: 'A vector of partial derivatives', created: now - 2 * 864e5, updated: now, srs: null }],
  meetings: [{ id: 'm1', title: 'Seminar: Ethics in AI', date: key(0), time: '23:00', duration: 60, recurrence: 'none', updated: now }],
  journal: [{ id: 'j1', date: key(0), created: now, updated: now, body: 'Quiet morning.', mood: 'good', tags: [] }],
  folders: [{ id: 'f1', name: 'University', parentId: null }],
  courses: [{ id: 'c1', emoji: '🧠', title: 'Machine Learning Foundations', instructor: 'Andrew Ng', platform: 'Coursera', startDate: key(-5), endDate: key(9), status: 'active', color: 'blue',
    modules: [{ id: 'm1', title: 'Gradient descent and optimisation', lessons: [{ id: 'l1', title: 'Introduction to gradients and the chain rule', done: false, tags: ['#exam', '#maths'] }, { id: 'l2', title: 'Momentum', done: true, doneAt: now - 864e5 }] }],
    assignments: [{ id: 'a1', title: 'Weekly reflection · Week 1', due: key(2), weight: '5', grade: '', done: false, seriesId: 's', seriesTitle: 'Weekly reflection', seriesN: 1, seriesTotal: 4, repeat: 'weekly' }], notes: '', created: 1, updated: 1 },
    { id: 'c2', emoji: '🏛️', title: 'History of Islamic Spain', startDate: key(-3), endDate: key(40), status: 'active', color: 'orange', modules: [], assignments: [], notes: '', created: 1, updated: 1 }],
  tags: ['#ideas', '#work'],
};
let issues = 0;
const b = await chromium.launch();
/* every phone × view, a few at a time in one browser; screenshots at 1× (they're
   for checking layout, not for show — set FOLIO_SHOT_SCALE=3 for crisp ones) */
const SCALE = Number(process.env.FOLIO_SHOT_SCALE || 1);
const jobs = Object.entries(PHONES).flatMap(([phone, vp]) => VIEWS.map(view => ({ phone, vp, view })));
const lines = new Array(jobs.length);
async function one({ phone, vp, view }, idx) {
    const [v, sub] = view.split(':');
    const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: SCALE, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await ctx.addInitScript(([d, v, sub]) => {
      localStorage.setItem('folio_v1', JSON.stringify({ ...d, ui: { view: v, noteId: sub === 'open' ? 'n1' : null } }));
      localStorage.setItem('folio_theme', 'cafe'); localStorage.setItem('folio_theme_cafe_intro', '1');
      localStorage.setItem('folio_tasks_layout', sub === 'columns' ? 'columns' : 'list');
      // iOS safe areas (Chromium can't emulate env()): Dynamic Island + home indicator
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:62px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });
    }, [data, v, sub]);
    await page.goto(BASE + '');
    await page.waitForSelector('.main', { timeout: 30000 });
    await page.waitForTimeout(700);
    if (sub === 'archive') { await page.click('button:has-text("Archive")'); await page.click('button:has-text("Open all folders")', { timeout: 1500 }).catch(() => {}); await page.waitForTimeout(300); await page.locator('.archive-folder').first().scrollIntoViewIfNeeded(); }
    if (sub === 'course') { await page.click('.cafe-course:has-text("Machine Learning")'); await page.waitForTimeout(400); }
    const r = await page.evaluate(() => {
      const W = innerWidth, H = innerHeight, out = [];
      const scrollsX = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1 && p !== document.body && p !== document.documentElement) return true; } return false; };
      for (const el of document.querySelectorAll('#app *')) {
        const rc = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (!rc.width || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
        if ((rc.right > W + 1 || rc.left < -1) && !scrollsX(el)) out.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ')[0]} ${Math.round(rc.left)}→${Math.round(rc.right)} "${(el.textContent || '').trim().slice(0, 30)}"`);
      }
      const nav = document.querySelector('.mobile-nav')?.getBoundingClientRect();
      const firstText = [...document.querySelectorAll('.main *')].find(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().height);
      return { overflow: out.slice(0, 6), pageW: document.documentElement.scrollWidth, W, navTop: nav && Math.round(H - nav.top), contentTop: firstText ? Math.round(firstText.getBoundingClientRect().top) : null };
    });
    const bad = r.overflow.length || r.pageW > r.W || errs.length || (sub !== 'archive' && r.contentTop !== null && r.contentTop < 62)   /* the archive view is scrolled on purpose */;
    if (bad) issues++;
    lines[idx] = (`${bad ? 'FAIL ' : 'PASS '} ${phone} ${view.padEnd(10)} nav ${r.navTop}px tall · content starts y=${r.contentTop}${r.pageW > r.W ? ` · page ${r.pageW}px wide` : ''}${r.overflow.length ? '\n        ' + r.overflow.join('\n        ') : ''}${errs.length ? ' · ' + errs.join(' | ') : ''}`);
    await page.screenshot({ path: `${OUT}/${phone}-${view.replace(':', '-')}.png` });
    await ctx.close();
}
let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < jobs.length) { const i = next++; await one(jobs[i], i); } }));
lines.forEach(l => console.log(l));
await b.close();
console.log(issues ? `\n${issues} with issues` : '\nall clean');
process.exit(issues ? 1 : 0);
