/* Handwriting kept as handwriting: a block in a note (and a journal entry) that
   the Apple Pencil draws on — not turned into text by Scribble. Saved as
   strokes; an optional typed version makes it searchable ("both"). A mouse
   stands in for the Pencil here (fingers scroll when "Pencil only" is on). */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'n1', emoji: '📝', title: 'Lecture notes', body: 'Typed intro.', tags: [], links: [], images: [], files: [], created: 1, updated: 1 }],
  journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'notes', noteId: 'n1' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('ERR', e.message); });
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.main');
if (!(await page.$('.editor-body'))) await page.click('button:has-text("Edit")');
await page.waitForSelector('.editor-body');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const note = async () => (await st()).notes.find(n => n.id === 'n1');
const scribble = async (sel, n = 3) => {
  const r = await page.locator(sel).boundingBox();
  for (let k = 0; k < n; k++) {
    const y = r.y + 40 + k * 30;
    await page.mouse.move(r.x + 40, y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(r.x + 40 + i * 25, y + (i % 2 ? 8 : -8));
    await page.mouse.up();
  }
};

console.log('--- add handwriting to a note');
await page.click('.editor-body'); await page.keyboard.press('End');
await page.click('button[aria-label="Add handwriting"]');
await page.waitForSelector('.ink-block.editing');
check('a handwriting block opens ready to write', !!(await page.$('.ink-block-bar')) && /Pencil only/.test(await page.textContent('.ink-block-bar')));
check('"Pencil only" is on by default (fingers scroll, palm doesn\'t draw)', await page.isChecked('.ink-block-bar input[type="checkbox"]'));
await scribble('.ink-block .ink-canvas', 3);
await page.click('.ink-block-bar button:has-text("Undo")');
await page.click('.ink-block-bar button:has-text("Done")');
await page.waitForSelector('.ink-block:not(.editing)');
let n = await note();
check('the note keeps its typed text and gets a handwriting marker', /Typed intro\./.test(n.body) && /\[ink:[^\]]+\]/.test(n.body), n.body);
check('handwriting saved as strokes (2 left after one undo), not text', n.inks?.length === 1 && n.inks[0].strokes?.length === 2 && n.inks[0].strokes[0].pts.length > 3, JSON.stringify(n.inks?.map(k => ({ s: k.strokes?.length }))));

console.log('--- both: a typed version');
await page.fill('.ink-block-text', 'Krebs cycle summary');
n = await note();
check('typed version saved with the handwriting', n.inks[0].text === 'Krebs cycle summary');

console.log('--- it stays handwriting');
await page.reload(); await page.waitForSelector('.main');
await page.waitForSelector('.ink-block');
check('handwriting shows in reading mode too', !(await page.$('.editor-body')));
const inked = await page.evaluate(() => { const c = document.querySelector('.ink-block canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k; });
check('after reloading, the ink is drawn back', inked > 200, String(inked));
check('viewing doesn\'t draw (only "Write" does)', await page.evaluate(() => getComputedStyle(document.querySelector('.ink-block canvas')).pointerEvents === 'none'));
await page.click('.ink-block-actions button:has-text("Write")');
await scribble('.ink-block .ink-canvas', 1);
await page.click('.ink-block-bar button:has-text("Done")'); await page.waitForTimeout(200);
check('write more later', (await note()).inks[0].strokes.length === 3);

console.log('--- find it');
await page.click('.sidebar .nav-item:has-text("Notes")'); await page.waitForTimeout(200);
const search = page.locator('input[placeholder*="Search"]').first();
await search.fill('krebs'); await page.waitForTimeout(200);
check('search finds the note by its handwriting\'s typed version', /Lecture notes/.test(await page.textContent('.main')));
await search.fill('');
check('note card shows it has handwriting', /handwriting/.test(await page.textContent('.main')));
console.log('--- journal');
await page.click('.sidebar .nav-item:has-text("Journal")'); await page.waitForSelector('.card textarea');
await page.click('button[aria-label="Add handwriting"]');
await page.waitForSelector('.ink-block.editing');
await scribble('.ink-block .ink-canvas', 2);
check('a handwriting-only entry can be saved', await page.isEnabled('button:has-text("Save entry")'));
await page.fill('.ink-block-text', 'grateful for a quiet morning');
await page.click('button:has-text("Save entry")'); await page.waitForTimeout(300);
const j = (await st()).journal[0];
check('entry saved with its handwriting (2 strokes) and typed version', j && j.body === '' && j.inks?.[0]?.strokes?.length === 2 && j.inks[0].text === 'grateful for a quiet morning', JSON.stringify(j && { b: j.body, s: j.inks?.[0]?.strokes?.length, t: j.inks?.[0]?.text }));
check('the composer is clear again', !(await page.$('.card .ink-block.editing')) && !!(await page.$('button[aria-label="Add handwriting"]')));
check('the entry shows the handwriting', (await page.$$('.ink-block')).length >= 1 && !!(await page.$('.ink-block canvas')));
await page.fill('input[placeholder="Search entries by text…"]', 'quiet morning'); await page.waitForTimeout(200);
check('journal search finds it by the typed version', (await page.$$('.ink-block')).length === 1);
await page.fill('input[placeholder="Search entries by text…"]', '');
/* typed text and handwriting together */
await page.fill('.card textarea', 'Typed part.');
await page.click('button[aria-label="Add handwriting"]');
await scribble('.ink-block.editing .ink-canvas', 1);
await page.click('button:has-text("Save entry")'); await page.waitForTimeout(300);
const j2 = (await st()).journal[0];
check('both in one entry: typed text and handwriting', j2.body === 'Typed part.' && j2.inks?.[0]?.strokes?.length === 1);

check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
