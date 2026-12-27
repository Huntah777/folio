/* A long note list draws in pages as you scroll, and a big copy is stored
   without losing the last edit. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d !== undefined ? `  (${d})` : '')); };
const now = Date.now();
const notes = Array.from({ length: 300 }, (_, i) => ({ id: 'n' + i, emoji: '📝', title: `Note ${i}.`, body: 'Some text in the note. '.repeat(400), tags: [], links: [], images: [], files: [], created: now - i * 36e5, updated: now - i * 36e5 }));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (localStorage.getItem('folio_v1')) return; localStorage.setItem('folio_v1', s); localStorage.setItem('folio_theme_cafe_intro', '1'); }, JSON.stringify({ notes, tasks: [], ui: { view: 'notes' } }));
await page.goto(BASE); await page.waitForSelector('.note-card');
const count = () => page.$$eval('.note-card', n => n.length);
const first = await count();
check('opening draws the first part of the list, not all 300', first >= 60 && first < 200, first);
for (let i = 0; i < 12; i++) { await page.locator('.note-card').last().scrollIntoViewIfNeeded(); await page.waitForTimeout(120); }
check('scrolling down reaches every note', await count() === 300, await count());
await page.fill('input[placeholder^="Search notes"]', 'Note 287.'); await page.waitForTimeout(400);
check('search covers the whole list', await count() === 1 && /Note 287/.test(await page.textContent('.note-card')));
await page.fill('input[placeholder^="Search notes"]', ''); await page.waitForTimeout(300);
await page.click('.note-card:has-text("Note 4.")'); await page.click('button[title="Edit this note"]');
const ta = page.locator('.cafe-editor-sheet textarea.editor-body').last(); await ta.click(); await page.keyboard.press('Control+End');
await page.keyboard.type('and the very last word');
const fits = await ta.evaluate(el => el.scrollHeight - el.clientHeight <= 1);
check('the text box still grows with the text', fits);
await page.reload();   /* straight away: the latest edit must already be on its way to storage */
const body = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).notes.find(n => n.id === 'n4').body);
check('closing right after typing keeps every letter', body.endsWith('and the very last word'), body.slice(-40));
check('no page errors', !errors.length, errors.join(' | '));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
