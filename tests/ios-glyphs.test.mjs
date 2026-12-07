/* iPhone/iPad draw some text symbols (▶ ✔ ⚠ ⏱ …) as colourful emoji unless the
   character is followed by U+FE0E. Folio uses SVG icons instead; this scans the
   rendered text of every page and the main windows for any that crept back in.
   Deliberate emoji (☕, 📚, or anything with U+FE0F) are fine. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const RISKY = '▶◀⏸⏹⏺⏭⏮⏯⏩⏪⏫⏬✔✖➡⬅⬆⬇↩↪⤴⤵↔↕↖↗↘↙⚠✏✒✂ℹ⏱⏲⏰⌛⌚☑▪▫◻◼◽◾♻‼⁉〰✳✴❇';
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const NOW = Date.now();
const seed = {
  notes: [{ id: 'n1', emoji: '📖', title: 'Note', body: '# Heading\n\n- [ ] todo\n\n```python\nprint(1)\n```', tags: ['#ideas'], links: [], images: [], files: [], created: NOW, updated: NOW }],
  tasks: [{ id: 't1', title: 'Task', done: false, priority: 'high', due: key(0), tags: ['#work'], subtasks: [{ id: 's', title: 'Sub', done: false }], created: NOW, updated: NOW, timeBlock: 60, blocked: true, blockedReason: 'Waiting' },
          { id: 'ar', title: 'Archived', done: true, archived: true, priority: 'low', due: '', tags: [], subtasks: [], created: NOW - 9 * 864e5, updated: NOW }],
  meetings: [{ id: 'm1', title: 'Weekly sync', time: '10:00', duration: 30, attendees: 'Sam', date: key(0), recurrence: 'weekly', recurrenceDays: [1, 3], recurrenceEnd: '', updated: 1 }],
  journal: [{ id: 'j1', date: key(0), created: NOW, updated: NOW, body: 'Entry', mood: 'good', tags: [] }],
  worklog: [{ id: 'w', date: key(0), done: [{ id: 'd', text: 'Did a thing' }], happened: '', convos: [{ id: 'c', who: 'Sam', said: 'Hi' }], decisions: '', blockers: '', followups: [{ id: 'f', text: 'Follow up' }], tags: [], created: NOW, updated: NOW }],
  folders: [{ id: 'f1', name: 'University', parentId: null }, { id: 'f2', name: 'Maths', parentId: 'f1' }],
  courses: [{ id: 'c', emoji: '🧠', title: 'Course', startDate: key(-5), endDate: key(30), status: 'active', color: 'blue', notes: '', created: 1, updated: 1,
    modules: [{ id: 'm', title: 'Module', lessons: [{ id: 'l', title: 'Lesson', done: false, tags: ['#exam'], planDate: key(0), planTime: '18:00' }, { id: 'l2', title: 'Done lesson', done: true, doneAt: NOW - 864e5 }] }],
    assignments: [{ id: 'a1', title: 'Reflection · Week 1', due: key(2), weight: '5', grade: '', done: false, seriesId: 's', seriesTitle: 'Reflection', seriesN: 1, seriesTotal: 4, repeat: 'weekly' }, { id: 'a2', title: 'Reflection · Week 2', due: key(9), weight: '5', grade: '', done: false, seriesId: 's', seriesTitle: 'Reflection', seriesN: 2, seriesTotal: 4, repeat: 'weekly' }] }],
  flashcards: [{ id: 'k', courseId: 'c', lessonId: 'l', type: 'cloze', text: 'A {{blank}} here', back: '', created: NOW - 3 * 864e5, updated: 1, srs: null }],
  tags: ['#ideas', '#work', '#exam'],
};
const inkLab = { template: 'cornell', videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', pages: [{ id: 'p', strokes: [{ id: 's', tool: 'pen', color: '#1f2430', size: 3, pen: true, t: 75, pts: [[350, 300, .5], [500, 305, .6], [600, 300, .5]] }] }] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
await ctx.addInitScript(([s, ink]) => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_inklab_v1', JSON.stringify(ink)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, [seed, inkLab]);
await page.goto(BASE); await page.waitForSelector('.main');
const scan = () => page.evaluate(RISKY => {
  const hits = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.textContent;
    for (let i = 0; i < t.length; i++) if (RISKY.includes(t[i]) && t[i + 1] !== '︎' && t[i + 1] !== '️') hits.push(`"${t.trim().slice(0, 40)}" (${t[i]})`);
  }
  for (const el of document.querySelectorAll('[placeholder],[title],[aria-label]')) for (const a of ['placeholder', 'title']) {
    const v = el.getAttribute(a) || ''; for (let i = 0; i < v.length; i++) if (RISKY.includes(v[i]) && v[i + 1] !== '︎' && v[i + 1] !== '️') hits.push(`${a}="${v.slice(0, 40)}" (${v[i]})`);
  }
  return [...new Set(hits)];
}, RISKY);
const nav = async v => { await page.click(`.sidebar .nav-item:has-text("${v}")`); await page.waitForTimeout(300); };
const all = {};
const record = async label => { const h = await scan(); if (h.length) all[label] = h; };
for (const v of ['Today', 'Notes', 'Journal', 'Work log', 'Tasks', 'Calendar', 'Tags', 'Folders', 'Student', 'Admin']) { await nav(v); await record(v); }
await nav('Notes'); await page.click('.note-card >> nth=0').catch(() => {}); await page.waitForTimeout(300); await record('note open');
await nav('Tasks'); await page.click('button:has-text("Archive")').catch(() => {}); await page.waitForTimeout(200); await record('tasks + archive');
await page.click('.journal-switch button:has-text("Columns")').catch(() => {}); await page.waitForTimeout(200); await record('tasks columns');
await nav('Folders'); await page.click('button[aria-label^="Move "]').catch(() => {}); await page.waitForTimeout(200); await record('move folder'); await page.keyboard.press('Escape');
await nav('Calendar'); await page.click('.cal-meeting button[title="Edit meeting"]').catch(() => {}); await page.waitForTimeout(200); await record('meeting editor'); await page.keyboard.press('Escape'); await page.mouse.click(5, 5);
await nav('Student'); await page.locator('button:has-text("focus")').first().click(); await page.waitForTimeout(200); await record('timer running');
await page.click('.cafe-course:has-text("Course")'); await page.waitForTimeout(300); await record('course page');
await page.click('.lesson-title:has-text("Lesson")').catch(() => {}); await page.waitForTimeout(200); await record('lesson panel'); await page.keyboard.press('Escape');
await page.click('button[aria-label="Flashcards for Lesson"]').catch(() => {}); await page.waitForTimeout(200); await record('flashcards'); await page.keyboard.press('Escape');
await nav('Tasks'); await page.waitForTimeout(400); await record('floating timer');
await page.goto(BASE + '?view=ink'); await page.waitForSelector('.ink-canvas'); await page.waitForTimeout(400); await record('handwriting lab');
const bad = Object.entries(all);
/* and in the source, so states this walk doesn't reach are covered too */
{
  const fs = await import('node:fs'); const { ROOT } = await import('./lib/env.mjs');
  const src = fs.readFileSync(ROOT + '/src/app.jsx', 'utf8').split('\n');
  const found = [];
  src.forEach((l, i) => { if (l.includes('emojis:')) return; for (let k = 0; k < l.length; k++) if (RISKY.includes(l[k]) && l[k + 1] !== '\uFE0E' && l[k + 1] !== '\uFE0F') found.push(`src/app.jsx:${i + 1} (${l[k]})`); });
  check('source: every such symbol carries the text-style marker', found.length === 0, found.slice(0, 12).join(', '));
}
check(`no symbol that iOS would draw as an emoji, on ${17} pages and windows`, bad.length === 0, bad.map(([k, v]) => `${k}: ${v.join(', ')}`).join(' | '));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
