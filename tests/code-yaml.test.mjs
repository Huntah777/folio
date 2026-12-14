/* YAML is a code language (highlighted, e.g. CI pipelines), "yml" fences
   count as YAML, and the language list is readable (no brand colours on the
   system's grey list). */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const yml = 'deploy:\n  rules:\n    - if: \'$CI_PIPELINE_SOURCE == "merge_request_event"\'\n  variables:\n    TARGET_ENVIRONMENT: staging\n    AUTH0_CLIENT_ID: $STAGING_AUTH0_CLIENT_ID';
const seed = { notes: [{ id: 'n1', emoji: '📝', title: 'Pipeline', body: 'CI:\n\n```yml\n' + yml + '\n```\n', tags: [], links: [], images: [], files: [], created: 1, updated: 1 }],
  journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'notes', noteId: 'n1' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.main');
if (!(await page.$('.editor-body'))) await page.click('button:has-text("Edit")');
await page.waitForSelector('.editor-body');
const sel = page.locator('select').filter({ has: page.locator('option[value="mermaid"]') }).first();
check('yaml is in the language list', await sel.locator('option[value="yaml"]').count() === 1);
check('a ```yml fence is treated as YAML', (await sel.inputValue()) === 'yaml', await sel.inputValue());
check('YAML is highlighted (keys and strings)', await page.evaluate(() => !!document.querySelector('code.language-yaml .token.key') && !!document.querySelector('code.language-yaml .token.string')));
check('language names aren\'t drawn in brand colours', await sel.evaluate(s => [...s.options].every(o => !o.style.color)));
await sel.selectOption('python');
check('switching language still works', /```python\n/.test((await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')))).notes[0].body));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
