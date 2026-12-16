/* The Done list: most recently completed first; ticking one puts it on top. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const now = Date.now(), H = 3600000;
const T = (id, title, extra) => ({ id, title, priority: 'medium', due: '', tags: [], subtasks: [], created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], courses: [], worklog: [], ui: { view: 'tasks' },
  tasks: [T('old', 'Done this morning', { done: true, completedAt: now - 5 * H, updated: now - 5 * H }), T('new', 'Done just now', { done: true, completedAt: now - 60000, updated: now - 60000 }),
    T('legacy', 'Done before completion times', { done: true, updated: now - 3 * H }), T('mid', 'Done an hour ago', { done: true, completedAt: now - H, updated: now - H }), T('open', 'Still to do', { done: false, completedAt: null })] };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.cafe-taskcard');
/* the cards after the "Done · N" heading, in page order */
const doneOrder = () => page.evaluate(() => {
  const head = [...document.querySelectorAll('*')].find(s => s.children.length === 0 && /^Done\s*·\s*\d+$/.test(s.textContent.trim()));
  const cards = [...document.querySelectorAll('.cafe-taskcard')].filter(c => head.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
  return cards.map(c => (c.querySelector('[style*="line-through"]') || c).textContent.trim().match(/^(Done [a-z ]+?|Still to do)(?=#|$|\s{2})|Done just now|Done an hour ago|Done before completion times|Done this morning|Still to do/i)?.[0].trim());
});
let o = await doneOrder();
check('most recently completed first', o.join('|') === 'Done just now|Done an hour ago|Done before completion times|Done this morning', o.join(' | '));
await page.locator('.cafe-taskcard:has-text("Still to do") [role="checkbox"]').first().click();
await page.waitForTimeout(200);
if (await page.$('.debrief')) await page.click('.debrief button:has-text("Skip")');
o = await doneOrder();
check('ticking a task puts it at the top', o[0] === 'Still to do', o.join(' | '));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
