import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';

let fails = 0;
const check = (label, ok, detail) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (!ok && detail ? `  (${detail})` : '')); };
const { mergeState } = await import(fileUrl('functions/api/state.js'));
const NOW = Date.now(), DAY = 86400e3;
const note = (id, tags, updated = NOW - DAY) => ({ id, title: id, body: '', tags, updated, created: 1 });

console.log('--- server merge');
{
  const existing = { notes: [note('n1', ['#work'])], tags: ['#work', '#ideas'], tagsDeleted: [{ tag: '#wrok', deletedAt: NOW - 1000 }] };
  const stale = { notes: [note('n1', ['#work'])], tags: ['#work', '#wrok', '#ideas'] };              // a device that never saw the rename
  const out = mergeState(existing, stale, NOW);
  check('a stale device can\'t bring a renamed tag back', !out.tags.includes('#wrok') && out.tags.includes('#work') && out.tags.includes('#ideas'), JSON.stringify(out.tags));
  check('tombstone survives the merge', out.tagsDeleted?.some(t => t.tag === '#wrok'));
}
{
  const existing = { notes: [], tags: ['#work'], tagsDeleted: [{ tag: '#wrok', deletedAt: NOW - 1000 }] };
  const incoming = { notes: [note('n9', ['#wrok'], NOW)], tags: ['#work', '#wrok'] };                 // an item still really uses it
  const out = mergeState(existing, incoming, NOW);
  check('a tombstoned tag stays while an item still uses it', out.tags.includes('#wrok'));
}
{
  const out = mergeState({ tagsDeleted: [{ tag: '#a', deletedAt: NOW - 5000 }, { tag: '#old', deletedAt: NOW - 100 * DAY }] },
                        { tagsDeleted: [{ tag: '#a', deletedAt: NOW - 10 }] }, NOW);
  check('latest tombstone per tag wins; old ones are pruned after 90 days', out.tagsDeleted.length === 1 && out.tagsDeleted[0].deletedAt === NOW - 10);
}
{
  const out = mergeState({ tags: ['#x', '#y'] }, { tags: ['#y', '#z'] }, NOW);
  check('no tombstones: tag list is the plain union as before', JSON.stringify(out.tags) === '["#x","#y","#z"]' && out.tagsDeleted === undefined);
}
{ // parity with the app's own functions
  const src = fs.readFileSync(ROOT + '/src/app.jsx', 'utf8');
  const grab = re => src.match(re)[0];
  const code = [
    'const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;',
    grab(/function mergeTagTombstones\([\s\S]*?\n}\n/),
    grab(/function liveTagList\([\s\S]*?\n}\n/),
    '({ mergeTagTombstones, liveTagList })',
  ].join('\n');
  const C = vm.runInNewContext(code, { Date });
  let mism = 0, first = '';
  const pool = ['#a', '#b', '#c', '#d'];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const side = () => ({
      notes: rnd() < 0.5 ? [note('n' + Math.floor(rnd() * 3), pool.filter(() => rnd() < 0.3), NOW - Math.floor(rnd() * 5) * 1000)] : [],
      tags: pool.filter(() => rnd() < 0.6),
      tagsDeleted: pool.filter(() => rnd() < 0.3).map(tag => ({ tag, deletedAt: NOW - Math.floor(rnd() * 5) * 1000 })),
    });
    const ex = side(), inc = side();
    const out = mergeState(ex, inc, NOW);
    const tombs = C.mergeTagTombstones(inc.tagsDeleted, ex.tagsDeleted, NOW);
    const clientTags = C.liveTagList([...new Set([...ex.tags, ...inc.tags])], tombs, out);
    const key = a => JSON.stringify([...a].sort((x, y) => (x.tag || x) < (y.tag || y) ? -1 : 1));
    if (key(clientTags) !== key(out.tags) || key(tombs) !== key(out.tagsDeleted || [])) { mism++; first ||= JSON.stringify({ ex, inc, server: out.tags, client: clientTags }).slice(0, 300); }
  }
  check('server and app agree on 400 random tag states', mism === 0, first);
}

console.log('--- Tags page');
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const T0 = NOW - 3 * DAY;
const seed = {
  notes: [{ ...note('n1', ['#wrok', '#ideas'], T0), body: 'x' }, { ...note('n2', ['#work'], T0 + 5), body: 'y' }],
  tasks: [{ id: 't1', title: 'A task', done: false, priority: 'low', due: '', tags: ['#wrok', '#work'], subtasks: [], created: 1, updated: T0 + 9 }],
  journal: [{ id: 'j1', date: key(0), created: T0, updated: T0 + 3, body: 'entry', prompt: null, mood: 'good', tags: ['#wrok'] }],
  meetings: [], folders: [], courses: [], tags: ['#work', '#wrok', '#ideas'],
};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => {
  window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective));
  if (sessionStorage.getItem('seeded')) return;
  localStorage.setItem('folio_v1', JSON.stringify({ ...s, ui: { view: 'tags' } }));
  localStorage.setItem('folio_theme', 'cafe'); localStorage.setItem('folio_theme_cafe_intro', '1');
  sessionStorage.setItem('seeded', '1');
}, seed);
await page.goto(BASE + '');
await page.waitForSelector('text=Most used', { timeout: 30000 });
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));

await page.click('button[aria-label="Rename #wrok"]');
check('rename dialog says how many items change', !!(await page.$('.modal >> text=on 3 items')));
check('dialog text is readable (uses the app modal)', await page.$eval('.modal', m => getComputedStyle(m).color !== 'rgb(246, 234, 216)'));
await page.fill('input[aria-label="New tag name"]', 'work');
check('renaming onto an existing tag offers a merge', !!(await page.$('.modal >> text=already exists')) && !!(await page.$('.modal button:has-text("Merge")')));
await page.click('.modal button:has-text("Merge")');
await page.waitForTimeout(200);
let s = await st();
const all = [...s.notes, ...s.tasks, ...s.journal];
check('no item keeps the misspelt tag', all.every(it => !(it.tags || []).includes('#wrok')));
check('items now carry the right tag, without duplicates', s.notes.find(n => n.id === 'n1').tags.join() === '#work,#ideas' && s.tasks[0].tags.join() === '#work' && s.journal[0].tags.join() === '#work');
check('tag list loses the misspelling', !s.tags.includes('#wrok') && s.tags.includes('#work'));
check('a tombstone is left for sync', s.tagsDeleted?.some(t => t.tag === '#wrok'));
check('changed items are marked edited by just 1ms (order unchanged)', s.notes.find(n => n.id === 'n1').updated === T0 + 1 && s.notes.find(n => n.id === 'n2').updated === T0 + 5);
check('Tags page no longer shows it', !(await page.$('button[aria-label="Rename #wrok"]')));

await page.click('button[aria-label="Rename #ideas"]');
await page.fill('input[aria-label="New tag name"]', '  big ideas ');
check('new name is normalised like the tag editor does', !!(await page.$('.modal >> text=Will become #big-ideas')));
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
s = await st();
check('rename to a brand-new name works', s.tags.includes('#big-ideas') && !s.tags.includes('#ideas') && s.notes.find(n => n.id === 'n1').tags.includes('#big-ideas'));

await page.click('button[aria-label="Rename #work"]');
await page.fill('input[aria-label="New tag name"]', '');
check('empty name can\'t be saved', await page.$eval('.modal button[type="submit"]', b => b.disabled));
await page.keyboard.press('Escape');
check('Escape closes without changes', !(await page.$('.modal')) && (await st()).tags.includes('#work'));

await page.click('button[aria-label="Delete #big-ideas"]');
await page.click('.modal button:has-text("Delete")');
await page.waitForTimeout(200);
s = await st();
check('delete removes it everywhere and leaves a tombstone too', !s.tags.includes('#big-ideas') && s.notes.every(n => !n.tags.includes('#big-ideas')) && s.tagsDeleted.some(t => t.tag === '#big-ideas'));
check('no CSP violations or page errors on the Tags page', (await page.evaluate(() => window.__csp.length)) === 0 && errors.length === 0, errors.join(' | '));
await ctx.close();

console.log('--- syncing after a rename against an out-of-date server copy');
{
  const ctx2 = await browser.newContext({ serviceWorkers: 'block' });
  const pg = await ctx2.newPage();
  let putBody = null;
  const remote = { notes: [{ ...note('n1', ['#wrok'], T0), body: 'x' }], tasks: [], journal: [], tags: ['#work', '#wrok'], ui: { view: 'tags' } };
  const local  = { notes: [{ ...note('n1', ['#work'], T0 + 1), body: 'x' }], tasks: [], journal: [], tags: ['#work'], tagsDeleted: [{ tag: '#wrok', deletedAt: NOW - 500 }], ui: { view: 'tags' } };
  await pg.route('**/api/state*', async r => {
    if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(remote) });
    putBody = mergeState(putBody || remote, JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await pg.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
  await ctx2.addInitScript(l => { localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_v1', JSON.stringify(l)); localStorage.setItem('folio_theme_cafe_intro', '1'); }, local);
  await pg.goto(BASE + '');
  await pg.waitForSelector('.main', { timeout: 30000 });
  await pg.waitForTimeout(1500);
  check('after syncing, the misspelling stays gone', !!putBody && !putBody.tags.includes('#wrok') && putBody.notes[0].tags.join() === '#work', JSON.stringify(putBody && { tags: putBody.tags, n1: putBody.notes[0].tags }));
  await ctx2.close();
}
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
