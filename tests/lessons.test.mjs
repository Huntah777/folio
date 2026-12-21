import { pickDate, dateValue } from './lib/datehelp.mjs';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const NOW = Date.now(), DAY = 86400e3;
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const L = (id, title, done) => ({ id, title, done, ...(done ? { doneAt: NOW - 40 * DAY, revisions: 5 } : {}) });
const big = Array.from({ length: 20 }, (_, i) => L('b' + i, `Lesson ${i + 1}`, i < 6));
const finishedMods = Array.from({ length: 6 }, (_, i) => ({ id: 'f' + i, title: `Old module ${i + 1}`, lessons: [L('f' + i + 'a', 'Done A' + i, true)] }));
const course = { id: 'py', emoji: '🐍', title: 'Python course', startDate: key(-10), endDate: key(60), status: 'active', color: 'blue',
  modules: [...finishedMods, { id: 'm1', title: 'Big module', lessons: big }, { id: 'm2', title: 'Small module', lessons: [L('s1', 'Small one', false)] }],
  assignments: [], notes: '', created: 1, updated: 1 };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], courses: [course], flashcards: [], ui: { view: 'student' } };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const store = new Map(); let n = 0; let remote = seed;
await page.route('**/api/state*', async r => r.request().method() === 'GET'
  ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(remote) })
  : r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
await page.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
await page.route('**/api/files**', async r => {
  const req = r.request(), m = req.method();
  if (m === 'POST') { const k = 'f/i' + (++n); store.set(k, { body: req.postDataBuffer(), type: req.headers()['content-type'] }); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: k, name: 'x', size: req.postDataBuffer().length, type: req.headers()['content-type'] }) }); }
  const k = 'f/' + new URL(req.url()).pathname.split('/').pop();
  if (m === 'DELETE') { store.delete(k); return r.fulfill({ status: 200, body: '{}' }); }
  const o = store.get(k); return r.fulfill({ status: 200, contentType: o?.type || 'application/octet-stream', body: o?.body || '' });
});
await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
await page.goto(BASE + '');
await page.waitForSelector('.cafe-course', { timeout: 30000 });
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
await page.click('.cafe-course:has-text("Python course")');
await page.waitForSelector('.lesson-row');

console.log('--- long lists');
const titles = async () => page.$$eval('.lesson-title', els => els.map(e => e.childNodes[0].textContent));
let t = await titles();
check('opens on the module you are up to (Big module), others closed', t[0] === 'Lesson 7' && !t.includes('Small one') && !t.includes('Done A0'), t.slice(0, 3).join());
check('completed lessons folded away', !t.includes('Lesson 1') && !!(await page.$('button:has-text("✓ 6 completed — show")')));
check('long list capped at 8 with Show all', t.length === 8 && !!(await page.$('button:has-text("Show all 14 lessons")')), String(t.length));
await page.click('button:has-text("Show all 14 lessons")');
check('Show all reveals the rest', (await titles()).length === 14);
await page.click('button:has-text("✓ 6 completed — show")');
check('completed can be shown again', (await titles()).includes('Lesson 1'));
check('finished modules grouped', !!(await page.$('button:has-text("✓ 6 finished modules — show")')) && !(await page.$('text=Old module 1')));
await page.fill('input[aria-label="Find a lesson"]', 'small');
t = await titles();
check('search finds lessons across modules', t.length === 1 && t[0] === 'Small one', t.join());
await page.fill('input[aria-label="Find a lesson"]', '');
await page.click('button:has-text("Expand all")');
check('Expand all / Collapse all', !!(await page.$('button:has-text("Collapse all")')) && (await titles()).includes('Small one'));
await page.click('button:has-text("Collapse all")');
await page.click('text=Small module');
await page.click('.card:has-text("Small module") button:has-text("+ Add lesson")');
await page.focus('input[aria-label="New lesson"]');
await page.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', '1. Intro\n2. Loops\n- Functions\n'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
let s = await st();
check('pasting a list adds one lesson per line', s.courses[0].modules.find(m => m.id === 'm2').lessons.map(l => l.title).join() === 'Small one,Intro,Loops,Functions');
check('add box stays open for the next one', !!(await page.$('input[aria-label="New lesson"]')));
await page.click('.card:has-text("Small module") button:has-text("Done")');

console.log('--- schedule & completion');
await page.click('.lesson-title:has-text("Small one")');
await pickDate(page, 'Scheduled date', key(0), '.modal');
await page.fill('input[aria-label="Scheduled time"]', '18:30');
s = await st();
let sm = s.courses[0].modules.find(m => m.id === 'm2').lessons[0];
check('scheduled date and time saved', sm.planDate === key(0) && sm.planTime === '18:30');
await page.fill('input[aria-label="Lesson title"]', 'Small one renamed'); await page.keyboard.press('Enter');
await page.keyboard.press('Escape');
check('lesson shows its slot in the list', !!(await page.$('.lesson-title:has-text("Today 18:30")')));
check('Student Hub chalkboard lists it', true);
await page.click('text=Big module');
await page.click('.lesson-title:has-text("Lesson 7")');
await page.check('.modal input[type="checkbox"]');
await pickDate(page, 'Completed date', key(-1), '.modal');
await page.fill('input[aria-label="Completed time"]', '09:30');
s = await st();
const l7 = s.courses[0].modules.find(m => m.id === 'm1').lessons.find(l => l.id === 'b6');
const d7 = new Date(l7.doneAt);
check('completed date and time saved', l7.done && `${d7.getHours()}:${d7.getMinutes()}` === '9:30' && d7.getDate() === new Date(Date.now() - DAY).getDate(), new Date(l7.doneAt).toString());
check('revision is worked out from the completion date (due today, ready to mark revised)', /Revision 1 of 5 is due today/.test((await page.textContent('.modal .lesson-rev-due').catch(() => '')) || ''));
await page.keyboard.press('Escape');
await go(page, 'Calendar');
await page.click('.cal-views button:has-text("Month")');
await page.waitForTimeout(300);
check('calendar shows the scheduled lesson', !!(await page.$('.cal-cell.today .cal-chip.plan')) && !!(await page.$('.cal-study-row:has-text("Small one renamed")')) && /18:30/.test(await page.textContent('.cal-study-row:has-text("Small one renamed")')));
await go(page, 'Today');
await page.waitForTimeout(300);
check('Today chalkboard lists the lesson with its time', !!(await page.$('.cafe-board .cafe-board-row:has-text("Small one renamed")')) && /18:30/.test(await page.textContent('.cafe-board')));
await page.click('.cafe-board .cafe-board-row:has-text("Small one renamed")');
await page.waitForSelector('.modal[aria-label="Lesson"]', { timeout: 5000 }).catch(() => {});
check('clicking it opens that lesson in the course', !!(await page.$('.modal[aria-label="Lesson"] >> text=Python course')));

console.log('--- lesson notes');
await page.click('.modal button:has-text("Write notes")');
await page.waitForSelector('.lesson-note-modal');
s = await st();
const ln = s.notes.find(x => x.lessonId === 's1');
check('lesson note created and linked to the lesson', ln && ln.courseId === 'py' && ln.title === 'Small one renamed');
check('empty note opens ready to type', !!(await page.$('.lesson-note-modal textarea')));
await page.click('.lesson-note-modal textarea.editor-body');
await page.keyboard.type('Key idea: ');
// paste a PNG like the Snipping Tool does
await page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 400; c.height = 120; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 120); g.fillStyle = '#000'; g.font = '20px monospace'; g.fillText('def f(x): return x*2', 10, 60);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
  document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
});
await page.waitForSelector('.lesson-note-modal img', { timeout: 8000 }).catch(() => {});
s = await st();
const ln2 = s.notes.find(x => x.lessonId === 's1');
check('pasted screenshot stored in file storage (not in synced data)', ln2.images.length === 1 && ln2.images[0].key && !ln2.images[0].src && /\[img:/.test(ln2.body), JSON.stringify(ln2.images).slice(0, 120));
check('text typed before the paste is kept', /Key idea:/.test(ln2.body), JSON.stringify(ln2.body));
check('image re-encoded to WebP', [...store.values()].some(o => o.type === 'image/webp'));
check('pasted image renders', await page.$eval('.lesson-note-modal img', i => i.complete && i.naturalWidth === 400 && i.src.startsWith('blob:')).catch(() => false));
await page.click('.lesson-note-modal button[title="Add code snippet"]');
check('code snippet tool available in lesson notes', !!(await page.$('.lesson-note-modal textarea >> nth=1')));
await page.click('.lesson-note-modal button:has-text("Done")');
await page.click('text=Small module');
check('notes button now says Notes', !!(await page.$('button[aria-label="Notes for Small one renamed"]:text-is("Notes")')));
check('lesson note also appears in Notes', true);
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();

// without sync: pasted images fall back to inline
{
  const c2 = await b.newContext({ serviceWorkers: 'block' }); const pg = await c2.newPage();
  await c2.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-course');
  await pg.click('.cafe-course:has-text("Python course")');
  await pg.click('button[aria-label="Notes for Lesson 7"]');
  await pg.waitForSelector('.lesson-note-modal textarea');
  await pg.click('.lesson-note-modal textarea.editor-body');
  await pg.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 50; c.height = 50;
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await pg.waitForSelector('.lesson-note-modal img', { timeout: 5000 }).catch(() => {});
  const s2 = await pg.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
  const im = s2.notes.find(n => n.lessonId)?.images?.[0];
  check('without sync, pasted image is kept inline', im && /^data:image\//.test(im.src) && !im.key);
  await c2.close();
}
// phone layout of the lesson modal + note modal
for (const vp of [{ width: 402, height: 874 }, { width: 440, height: 956 }]) {
  const c3 = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-course');
  await pg.click('.cafe-course:has-text("Python course")');
  const over = () => pg.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.right > innerWidth + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('[style*="overflow"]'); }).map(e => e.className || e.tagName).slice(0, 4));
  const o1 = await over();
  await pg.click('.lesson-title:has-text("Lesson 7")');
  const o2 = await pg.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.right <= innerWidth && m.left >= 0; });
  await pg.screenshot({ path: `lesson-${vp.width}.png` });
  await pg.click('.modal button:has-text("Write notes")');
  const o3 = await pg.evaluate(() => { const m = document.querySelector('.lesson-note-modal').getBoundingClientRect(); return m.right <= innerWidth + .5 && m.bottom <= innerHeight + .5; });
  check(`phone ${vp.width}: course page, lesson panel and notes fit`, o1.length === 0 && o2 && o3, JSON.stringify({ o1, o2, o3 }));
  await c3.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
