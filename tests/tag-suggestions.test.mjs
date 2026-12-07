import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const tags = ['#Life', '#Thoughts', '#Decision', '#Gratitude', '#Audit', '#CBT', '#Work', '#Faith'];
const now = Date.now();
const journal = tags.map((t, i) => ({ id: 'j' + i, date: '2026-11-0' + (i + 1), created: now - 1e9, updated: now - 1e9, body: 'entry ' + i, prompt: null, mood: 'good', tags: [t] }));
const seed = { notes: [{ id: 'n1', emoji: '📝', title: 'Note', body: 'hello', tags: tags.slice(0, 6), links: [], images: [], created: 1, updated: 1 }, { id: 'n2', emoji: '📝', title: 'Other', body: 'x', tags: [], links: [], images: [], created: 2, updated: 2 }],
  tasks: [], meetings: [], journal, folders: [], tags, courses: [], ui: { view: 'journal' } };
const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 900 }, { width: 820, height: 1180 }, { width: 402, height: 874 }]) {
  const ctx = await b.newContext({ viewport: vp, serviceWorkers: 'block', ...(vp.width < 500 ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE + ''); await page.waitForSelector('.main');
  await page.fill('textarea >> nth=0', 'Today was good').catch(() => {});
  await page.click('input[placeholder="#tag"]');
  await page.waitForSelector('.tag-suggest');
  const covered = await page.evaluate(() => [...document.querySelectorAll('.tag-suggest-item')].filter(it => {
    const r = it.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (y < 0 || y > innerHeight) return false;
    const top = document.elementFromPoint(x, y); return !it.contains(top);
  }).map(i => i.textContent));
  check(`${vp.width}px journal: every suggestion is on top, nothing covers it`, covered.length === 0, covered.join());
  const n = await page.$$eval('.tag-suggest-item', e => e.length);
  check(`${vp.width}px journal: list shows the tags`, n >= 6, String(n));
  await page.click('.tag-suggest-item:has-text("#Audit")');
  check(`${vp.width}px journal: picking one adds it`, !!(await page.$('.tag:has-text("#Audit")')));
  // note editor tag box
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.ui = { ...s.ui, view: 'notes', noteId: 'n2' }; localStorage.setItem('folio_v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('.main');
  await page.click('button:has-text("tag") >> nth=0').catch(() => {});
  const box = await page.$('input[placeholder="#tag"]');
  if (box) {
    await box.click(); await page.waitForSelector('.tag-suggest', { timeout: 3000 }).catch(() => {});
    const cov2 = await page.evaluate(() => [...document.querySelectorAll('.tag-suggest-item')].filter(it => { const r = it.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !it.contains(t); }).length);
    check(`${vp.width}px note: suggestions on top`, (await page.$$('.tag-suggest-item')).length > 0 && cov2 === 0);
    await page.click('.tag-suggest-item >> nth=0');
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
    check(`${vp.width}px note: picking adds the tag`, s.notes.find(x => x.id === 'n2').tags.length === 1);
  } else check(`${vp.width}px note: tag box found`, false);
  check(`${vp.width}px: no page errors`, !errors.length, errors.join('|'));
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
