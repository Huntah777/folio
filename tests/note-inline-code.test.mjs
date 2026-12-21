/* Code in notes: a code block sits close to the sentence it belongs to (no big
   empty gap from blank lines or a five-line minimum), a one-line block is one
   line tall, and inline code — `git init` inside a sentence — can be added
   from the toolbar or with Ctrl/⌘+E and reads as code in the preview. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const body = 'After you have initialised a local git repo with\n\n```bash\ngit init\n```\n\nThen make your first commit.';
const seed = { notes: [{ id: 'n1', emoji: '📝', title: 'Git', body, tags: [], links: [], images: [], files: [], created: 1, updated: 1 }],
  journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'notes', noteId: 'n1' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.main');
if (!(await page.$('.editor-body'))) await page.click('button[title="Edit this note"]');
await page.waitForSelector('.editor-body');
const saved = async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).notes[0].body;

const geo = () => page.evaluate(() => {
  const tas = [...document.querySelectorAll('textarea.editor-body')];
  const cw = document.querySelector('.code-wrap');
  const r = el => el.getBoundingClientRect();
  return { tas: tas.map(t => ({ top: r(t).top, bottom: r(t).bottom, h: r(t).height, scroll: t.scrollTop })),
           code: { top: r(cw).top, bottom: r(cw).bottom, h: r(cw).height },
           line: parseFloat(getComputedStyle(tas[0]).lineHeight) };
});
let g = await geo();
check('the sentence before the block is one line tall', g.tas[0].h < g.line * 1.6, `${g.tas[0].h} vs line ${g.line}`);
check('the block starts right under the sentence (no big gap)', g.code.top - g.tas[0].bottom < 48, `${g.code.top - g.tas[0].bottom}px`);
check('a one-line code block is one line tall', g.code.h <= 52, `${g.code.h}px`);
check('the text after the block sits close under it', g.tas[1].top - g.code.bottom < 24 && g.tas[1].h < g.line * 1.6, `${g.tas[1].top - g.code.bottom}px gap, ${g.tas[1].h}px tall`);
check('…and shows its words, not a blank line', g.tas[1].scroll > 0);
check('hiding the blank lines didn\'t change the note', (await saved()) === body);

/* The blank lines come back when the caret goes there, so Enter still works. */
const ta0 = page.locator('textarea.editor-body').first();
await ta0.click();
await ta0.evaluate(t => t.setSelectionRange(10, 10));
await page.waitForTimeout(50);
check('typing inside the sentence keeps it compact', (await geo()).tas[0].h < g.line * 1.6);
await page.keyboard.press('Control+End');
await page.waitForTimeout(50);
check('moving into the blank lines shows them again', (await geo()).tas[0].h > g.line * 2, `${(await geo()).tas[0].h}`);

/* Inline code from the toolbar: wraps the selection… */
await ta0.evaluate(t => { t.focus(); const i = t.value.indexOf('git repo'); t.setSelectionRange(i, i + 8); });
await page.click('button[aria-label="Inline code"]');
await page.waitForTimeout(80);
check('the toolbar button wraps the selection in backticks', (await saved()).startsWith('After you have initialised a local `git repo` with'), (await saved()).slice(0, 60));
/* …and unwraps it again. */
await page.click('button[aria-label="Inline code"]');
await page.waitForTimeout(80);
check('pressing it again unwraps it', (await saved()).startsWith('After you have initialised a local git repo with'), (await saved()).slice(0, 60));

/* Ctrl+E with nothing selected drops in `code`, selected, to type over. */
const ta1 = page.locator('textarea.editor-body').nth(1);
await ta1.click();
await ta1.evaluate(t => { const i = t.value.indexOf('commit.'); t.setSelectionRange(i + 6, i + 6); });
await page.keyboard.type(' with ');
await page.keyboard.press('Control+e');
await page.waitForTimeout(80);
await page.keyboard.type('git commit');
await page.waitForTimeout(80);
check('Ctrl+E inserts inline code to type into', (await saved()).endsWith('Then make your first commit with `git commit`.'), (await saved()).slice(-50));

/* Preview: the inline code reads as code within the sentence. */
await page.click('button[title="Preview rendered markdown"]');
await page.waitForSelector('.md-view');
const inl = await page.evaluate(() => {
  const c = [...document.querySelectorAll('.md-view code')].find(x => x.textContent === 'git commit');
  if (!c) return null;
  const p = c.parentElement;
  return { inPara: /first commit with/.test(p.textContent), mono: /Mono/.test(getComputedStyle(c).fontFamily), display: getComputedStyle(c).display };
});
check('preview shows `git commit` as code inside the sentence', inl && inl.inPara && inl.mono && inl.display === 'inline', JSON.stringify(inl));
const pg = await page.evaluate(() => {
  const v = document.querySelector('.md-view'), cw = document.querySelector('.code-wrap');
  return cw.getBoundingClientRect().top - v.getBoundingClientRect().bottom;
});
check('in preview the block sits close under the sentence', pg < 48, `${pg}px`);
await page.screenshot({ path: OUTDIR + '/note-inline-code.png' });
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
