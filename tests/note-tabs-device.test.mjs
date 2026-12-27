/* Which notes are open stays on each device: with sync on, opening notes on
   one device never opens them (or their tabs) on another. The other device
   shows an offer above its note list — "2 notes are open on your other
   device · Open them" — and only opens them when you tap it. "Not now"
   hides the offer, and a device never offers its own notes back to itself. */
import { chromium, BASE, OUTDIR, fileUrl } from './lib/env.mjs';
const { mergeState } = await import(fileUrl('functions/api/state.js'));
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const N = (id, title) => ({ id, emoji: '📝', title, body: 'About ' + title, tags: [], links: [], images: [], files: [], created: 1, updated: 1 });
/* one shared "server", merging the way functions/api/state.js does */
let remote = { notes: [N('n1', 'Git'), N('n2', 'Docker'), N('n3', 'Shopping')], tasks: [], meetings: [], journal: [], folders: [], tags: [], courses: [], ui: { view: 'notes', noteId: null } };
const b = await chromium.launch();
const errors = [];
const device = async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.route('**/api/state*', async r => {
    if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(remote) });
    const inc = JSON.parse(r.request().postData());
    remote = mergeState(remote, inc);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await ctx.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
  await ctx.addInitScript(() => { localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE); await page.waitForSelector('input[placeholder^="Search notes"]');
  return page;
};
const tabs = page => page.$$eval('button.note-tab-x', els => els.map(e => e.getAttribute('aria-label').replace(/^Close /, '')));
const saved = async (pred, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (pred()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const openFromList = async (page, title) => { await page.locator(`.main >> text=${title}`).first().click(); await page.waitForSelector(`button[aria-label="Close ${title}"]`); };

console.log('--- device A opens two notes');
const A = await device();
await openFromList(A, 'Git');
await openFromList(A, 'Docker');
check('device A has both open', (await tabs(A)).join() === 'Git,Docker', (await tabs(A)).join());
check('A tells the server which notes it has open', await saved(() => (remote.ui.openTabs || []).join() === 'n1,n2' && remote.ui.noteId === 'n2'), JSON.stringify(remote.ui));
check('A has no offer of its own notes', !(await A.$('.notes-elsewhere')));

console.log('--- device B, with its own note open');
const B = await device();
check('B opens nothing by itself', (await tabs(B)).length === 0, (await tabs(B)).join());
await B.locator('.notes-elsewhere').screenshot({ path: OUTDIR + '/note-tabs-offer.png' });
check('B offers the notes open on A', /2 notes are open on your other device/.test(await B.textContent('.notes-elsewhere').catch(() => '')));
await openFromList(B, 'Shopping');
check('B opening its own note doesn\'t touch the offer', /2 notes are open/.test(await B.textContent('.notes-elsewhere').catch(() => '')) && (await tabs(B)).join() === 'Shopping');
await B.click('.notes-elsewhere button:has-text("Open them")');
await B.waitForTimeout(200);
check('"Open them" opens A\'s notes as tabs here, alongside B\'s', (await tabs(B)).join() === 'Shopping,Git,Docker', (await tabs(B)).join());
check('…on the note A was on', await B.$eval('button[aria-label="Close Docker"]', el => getComputedStyle(el.parentElement).fontWeight !== '' && el.parentElement.querySelector('span:nth-child(2)').style.fontWeight === '600'));
check('…and the offer goes away', !(await B.$('.notes-elsewhere')));

console.log('--- back on A: it stays as it was');
check('B tells the server what it has open', await saved(() => (remote.ui.openTabs || []).join() === 'n3,n1,n2'), JSON.stringify(remote.ui));
await A.reload(); await A.waitForSelector('input[placeholder^="Search notes"]');
check('A still has just its own two tabs', (await tabs(A)).join() === 'Git,Docker', (await tabs(A)).join());
check('A is offered B\'s notes instead', /3 notes are open on your other device|“Shopping” is open/.test(await A.textContent('.notes-elsewhere').catch(() => '')), await A.textContent('.notes-elsewhere').catch(() => 'none'));
await A.click('.notes-elsewhere button[aria-label="Not now"]');
await A.waitForTimeout(150);
check('"Not now" hides the offer and opens nothing', !(await A.$('.notes-elsewhere')) && (await tabs(A)).join() === 'Git,Docker');

console.log('--- B reloads: no offer of its own notes');
await B.reload(); await B.waitForSelector('input[placeholder^="Search notes"]');
check('B keeps its tabs and isn\'t offered its own notes', (await tabs(B)).join() === 'Shopping,Git,Docker' && !(await B.$('.notes-elsewhere')), (await tabs(B)).join());
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
