import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], flashcards: [],
  courses: [{ id: 'py', emoji: '🐍', title: 'Python', startDate: key(-5), endDate: key(30), status: 'active', color: 'blue', notes: '', created: 1, updated: 1, assignments: [],
    modules: [{ id: 'm', title: 'Basics', lessons: [{ id: 'l', title: 'Functions', done: false }] }] }], ui: { view: 'student' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const store = new Map(); const deleted = []; let n = 0;
await page.route('**/api/state*', r => r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(seed) }) : r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
await page.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
await page.route('**/api/files**', async r => {
  const req = r.request(), m = req.method();
  if (m === 'POST') { const k = 'f/c' + (++n); store.set(k, { body: req.postDataBuffer(), type: req.headers()['content-type'] }); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: k, name: 'x', size: 1, type: req.headers()['content-type'] }) }); }
  const k = 'f/' + new URL(req.url()).pathname.split('/').pop();
  if (m === 'DELETE') { deleted.push(k); store.delete(k); return r.fulfill({ status: 200, body: '{}' }); }
  const o = store.get(k); return r.fulfill({ status: 200, contentType: o?.type || 'application/octet-stream', body: o?.body || '' });
});
await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
await page.goto(BASE + ''); await page.waitForSelector('.cafe-course', { timeout: 30000 });
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const pasteImg = sel => page.evaluate(async sel => {
  const c = document.createElement('canvas'); c.width = 300; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 80); g.fillStyle = '#000'; g.fillText('screenshot', 10, 40);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
  const el = document.querySelector(sel); el.focus(); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
}, sel);
await page.click('.cafe-course:has-text("Python")');
await page.click('button[aria-label="Flashcards for Functions"]');
// basic card: code in question, screenshot on answer
await page.fill('textarea[aria-label="Question"]', 'What does this print?');
await page.evaluate(() => { const t = document.querySelector('textarea[aria-label="Question"]'); t.setSelectionRange(t.value.length, t.value.length); });
await page.click('button[aria-label="Add code to question"]');
await page.keyboard.type('print(sum([1, 2, 3]))');
const q = await page.inputValue('textarea[aria-label="Question"]');
check('Code button wraps a ```python block', q === 'What does this print?\n```python\nprint(sum([1, 2, 3]))\n```\n', JSON.stringify(q));
await page.fill('textarea[aria-label="Answer"]', '6');
await pasteImg('textarea[aria-label="Answer"]');
await page.waitForSelector('.modal .fc-imgs.edit img', { timeout: 8000 }).catch(() => {});
check('pasted screenshot shows in the editor', !!(await page.$('.modal .fc-imgs.edit img')));
await page.click('.modal button:has-text("Add card")');
let s = await st();
const c1 = s.flashcards[0];
check('card saved with code and an image stored in file storage', /```python/.test(c1.front) && c1.backImages?.length === 1 && c1.backImages[0].key && !c1.backImages[0].src);
check('card list shows a readable preview', /What does this print\? print\(sum/.test(await page.textContent('.modal .fc-row')));
// image-only question
await pasteImg('textarea[aria-label="Question"]');
await page.waitForFunction(() => document.querySelectorAll('.modal .fc-imgs.edit img').length >= 1);
await page.fill('textarea[aria-label="Answer"]', 'A screenshot answer');
await page.click('.modal button:has-text("Add card")');
s = await st();
check('a card can be just a screenshot (no question text)', s.flashcards.length === 2 && s.flashcards[1].front === '' && s.flashcards[1].frontImages.length === 1);
// cloze inside code
await page.click('.modal button:has-text("Fill in the blanks")');
await page.fill('textarea[aria-label="Sentence with blanks"]', 'Define a function:\n```python\n{{def}} double(x):\n    {{return}} x * 2\n```');
check('blank preview shows blanks inside the code', (await page.$$('.modal pre.fc-code .fc-blank-preview')).length === 2);
await page.click('.modal button:has-text("Add card")');
// abandoned draft image is deleted
await page.click('.modal button:has-text("Question & answer")');
await pasteImg('textarea[aria-label="Question"]');
await page.waitForTimeout(800);
const abandoned = [...store.keys()].pop();
await page.click('.modal button[aria-label="Close"]');
check('an image on an unsaved card is cleaned up', deleted.includes(abandoned), `${abandoned} / ${deleted}`);

console.log('--- study session');
await page.click('button[aria-label="Flashcards for Functions"]');
await page.click('.modal button:has-text("Review all")');
await page.waitForSelector('.fc-session');
for (let i = 0; i < 6 && !(await page.$('text=Nicely done')); i++) {
  if (await page.$('.fc-session pre.fc-code.cloze')) {
    check('code blanks are typed right inside the code', (await page.$$('.fc-session pre.fc-code.cloze input.fc-blank.code')).length === 2);
    await page.fill('input[aria-label="Blank 1"]', 'def'); await page.fill('input[aria-label="Blank 2"]', 'retrun');
    await page.click('.fc-session button:has-text("Check")');
    await page.waitForSelector('.fc-blank.code.close', { timeout: 3000 }).catch(() => {});
    check('typo inside code marked nearly right', !!(await page.$('.fc-blank.code.close')) && !!(await page.$('.fc-blank.code.right')),
      JSON.stringify(await page.$$eval('.fc-session .fc-blank', bs => bs.map(x => x.className + '=' + (x.value ?? x.textContent)))));
  } else if (await page.$('.fc-session pre.fc-code code')) {
    check('question code is syntax-highlighted', (await page.$$('.fc-session pre.fc-code code .token')).length > 0);
    await page.click('.fc-session button:has-text("Show answer")');
    await page.waitForSelector('.fc-session .fc-imgs img', { timeout: 8000 }).catch(() => {});
    check('answer screenshot shows after revealing', await page.$eval('.fc-session .fc-imgs img', i => i.naturalWidth === 300).catch(() => false));
  } else {
    check('screenshot question shows', !!(await page.$('.fc-session .fc-imgs img')));
    await page.click('.fc-session button:has-text("Show answer")');
  }
  await page.click('.fc-rate:has-text("Easy")');
}
check('session completes', !!(await page.$('text=Nicely done')));
await page.click('.fc-session button:has-text("Done")');
// deleting a card deletes its image
await page.click('button[aria-label="Flashcards for Functions"]');
page.once('dialog', d => d.accept());
await page.click('.modal .fc-row:has-text("What does this print") button[aria-label="Delete card"]');
for (let i = 0; i < 30 && !deleted.includes(c1.backImages[0].key); i++) await page.waitForTimeout(100);   /* the delete request is async */
check('deleting a card deletes its screenshot', deleted.includes(c1.backImages[0].key));
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  const sd = { ...seed, flashcards: [{ id: 'z', courseId: 'py', lessonId: 'l', type: 'basic', front: 'Long line:\n```python\nresult = some_function_with_a_long_name(argument_one, argument_two, argument_three)\n```', back: 'ok', created: 1, updated: 1, srs: null }] };
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, sd);
  await pg.goto(BASE + ''); await pg.waitForSelector('.cafe-course'); await pg.click('.cafe-course:has-text("Python")');
  await pg.click('.fc-course-card button:has-text("Study course")'); await pg.waitForSelector('.fc-session pre');
  const ok = await pg.evaluate(() => { const m = document.querySelector('.fc-session').getBoundingClientRect(); const p = document.querySelector('.fc-session pre').getBoundingClientRect(); return m.right <= innerWidth && p.right <= m.right && document.scrollingElement.scrollWidth <= innerWidth; });
  check('phone: long code scrolls inside its box, card fits', ok);
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
