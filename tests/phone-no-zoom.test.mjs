/* iPhone Safari zooms into text boxes under 16px and stays zoomed: on touch
   screens every text box is at least 16px; the code editor's box still lines
   up with the highlighted code under it; computers keep the smaller type. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'n', emoji: '📝', title: 'Code', body: 'Intro\n\n```javascript\nconst a = 1;\nconsole.log(a);\n```\n', tags: [], links: [], images: [], files: [], updated: 1, created: 1 }],
  journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], worklog: [], ui: { view: 'journal' } };
const small = () => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, select')]
  .filter(el => el.getBoundingClientRect().width && parseFloat(getComputedStyle(el).fontSize) < 16).map(el => (el.getAttribute('aria-label') || el.placeholder || el.className || el.tagName) + ' ' + getComputedStyle(el).fontSize);
const b = await chromium.launch();
const ph = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ph.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ph.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.main textarea');
const bad = [];
for (const v of ['journal', 'work', 'tasks', 'today', 'calendar', 'notes']) {
  await page.evaluate(v => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.ui.view = v; s.ui.noteId = v === 'notes' ? 'n' : null; localStorage.setItem('folio_v1', JSON.stringify(s)); }, v);
  await page.reload(); await page.waitForSelector('.main'); await page.waitForTimeout(300);
  if (v === 'notes' && !(await page.$('.editor-body'))) { await page.click('text=Code').catch(() => {}); await page.click('button:has-text("Edit")').catch(() => {}); await page.waitForTimeout(300); }
  bad.push(...(await page.evaluate(small)).map(x => `${v}: ${x}`));
}
check('phone: no text box under 16px (nothing for Safari to zoom into)', bad.length === 0, bad.slice(0, 6).join(' | '));
const align = await page.evaluate(() => {
  const ta = document.querySelector('.code-wrap textarea'), pre = document.querySelector('.code-wrap pre'); if (!ta || !pre) return null;
  const a = ta.getBoundingClientRect(), p = pre.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle(ta).lineHeight) * 0.78125, plh = parseFloat(getComputedStyle(pre).lineHeight);
  return { w: Math.abs(a.width - p.width) < 2, top: Math.abs(a.top - p.top) < 2, lines: Math.abs(lh - plh) < 0.5 };
});
check('phone: the code editor still lines up with its highlighting', align && align.w && align.top && align.lines, JSON.stringify(align));
await ph.close();
const dk = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const dp = await dk.newPage();
await dk.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
await dp.goto(BASE); await dp.waitForSelector('.main textarea');
check('computer: type sizes unchanged', (await dp.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input[placeholder="Search entries by text…"]')).fontSize))) < 16);
await dk.close();
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
