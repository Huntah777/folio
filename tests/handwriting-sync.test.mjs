/* With sync on, handwriting strokes are stored as a file (R2, like images) so
   lots of handwriting doesn't swell the synced notes: the note keeps only a
   key. Rewriting replaces the file and deletes the old one; it draws back
   from the file; removing the handwriting deletes it. */
import { chromium, BASE, fileUrl } from './lib/env.mjs';
const { mergeState } = await import(fileUrl('functions/api/state.js'));
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const store = new Map(); const deleted = []; let n = 0; let remote = null;
await page.route('**/api/state*', async r => {
  if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(remote) });
  remote = mergeState(remote || {}, JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
});
await page.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
await page.route('**/api/files**', async r => {
  const req = r.request(), m = req.method(), url = new URL(req.url());
  if (m === 'POST') { const key = 'f/k' + (++n); store.set(key, req.postDataBuffer()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key, name: 'handwriting.json', size: req.postDataBuffer().length, type: req.headers()['content-type'] }) }); }
  const key = 'f/' + url.pathname.split('/').pop();
  if (m === 'DELETE') { deleted.push(key); store.delete(key); return r.fulfill({ status: 200, body: '{}' }); }
  return r.fulfill({ status: 200, contentType: 'text/plain', body: store.get(key) || '' });
});
remote = { notes: [{ id: 'n1', emoji: '📝', title: 'Synced note', body: 'Intro.', tags: [], links: [], images: [], files: [], created: 1, updated: 1 }], tasks: [], meetings: [], journal: [], folders: [], tags: [], courses: [], ui: { view: 'notes', noteId: 'n1' } };
await ctx.addInitScript(() => { localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
await page.goto(BASE); await page.waitForSelector('text=Synced note');
/* the note open on the "other device" is offered, not opened — open it */
await page.click('.notes-elsewhere button:has-text("Open it")');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const scribble = async n => {
  const r = await page.locator('.ink-block .ink-canvas').boundingBox();
  for (let k = 0; k < n; k++) { const y = r.y + 40 + k * 30; await page.mouse.move(r.x + 40, y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(r.x + 40 + i * 25, y + (i % 2 ? 8 : -8)); await page.mouse.up(); }
};
if (!(await page.$('.editor-body'))) await page.click('button:has-text("Edit")');
await page.waitForSelector('.editor-body');
await page.click('.editor-body'); await page.click('button[aria-label="Add handwriting"]');
await page.waitForSelector('.ink-block.editing');
await scribble(2);
await page.click('.ink-block-bar button:has-text("Done")');
await page.waitForSelector('.ink-block:not(.editing)'); await page.waitForTimeout(200);
let ink = (await st()).notes[0].inks[0];
check('strokes go to file storage; the note keeps just a key', ink.key === 'f/k1' && !ink.strokes, JSON.stringify(ink).slice(0, 120));
const saved = JSON.parse(store.get('f/k1').toString());
check('the file holds the strokes', saved.strokes?.length === 2);
await page.click('.ink-block-actions button:has-text("Write")');
await scribble(1);
await page.click('.ink-block-bar button:has-text("Done")'); await page.waitForTimeout(300);
ink = (await st()).notes[0].inks[0];
check('writing more replaces the file and deletes the old one', ink.key === 'f/k2' && deleted.includes('f/k1') && JSON.parse(store.get('f/k2').toString()).strokes.length === 3);
await page.reload(); await page.waitForSelector('.ink-block canvas'); await page.waitForTimeout(500);
const inked = await page.evaluate(() => { const c = document.querySelector('.ink-block canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k; });
check('after reloading it draws back from the file', inked > 200, String(inked));
page.once('dialog', d => d.accept());
await page.click('.ink-block-actions button:has-text("Remove handwriting")'); await page.waitForTimeout(200);
check('removing the handwriting deletes its file', deleted.includes('f/k2') && !(await st()).notes[0].inks?.length);
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
