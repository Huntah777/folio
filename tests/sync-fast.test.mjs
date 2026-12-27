/* Sync sends and fetches only what changed, and the app opens from this
   device's copy without waiting for the network. The "server" is the real
   functions/api/state.js on an in-memory database, answering slowly. */
import { chromium, BASE, fileUrl } from './lib/env.mjs';
const { onRequest } = await import(fileUrl('functions/api/state.js'));
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d !== undefined ? `  (${d})` : '')); };
const N = (id, title, body, updated = 1) => ({ id, emoji: '📝', title, body, tags: [], links: [], images: [], files: [], created: 1, updated });
const T = (id, title) => ({ id, title, done: false, priority: 'medium', due: '', tags: [], subtasks: [], created: 1, updated: 1 });
let row = { data: JSON.stringify({ notes: Array.from({ length: 40 }, (_, i) => N('n' + i, 'Note ' + i, 'body '.repeat(200))), tasks: [T('t1', 'Buy milk')], meetings: [], journal: [], folders: [], tags: [], courses: [], ui: { view: 'notes' } }), updated_at: 5 };
const env = { SYNC_TOKEN: 't', DB: { prepare: sql => ({ first: async () => row && { ...row }, bind: (...a) => ({ run: async () => { if (/UPDATE/.test(sql) && row.updated_at === a[2]) { row = { data: a[0], updated_at: a[1] }; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; } }) }) } };
const server = () => JSON.parse(row.data);
const call = (method, body, headers = {}, qs = '') => onRequest({ env, request: new Request('http://x/api/state' + qs, { method, headers: { Authorization: 'Bearer t', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }) });
let delay = 0, down = false, log = [];
const b = await chromium.launch(); const errors = [];
const device = async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.route('**/api/**', r => r.fulfill({ status: 200, body: '{}' }));
  await ctx.route('**/api/state*', async r => {
    const q = r.request(), h = await q.allHeaders(), body = q.postData();
    if (delay) await new Promise(x => setTimeout(x, delay));
    if (down) return r.abort();
    const res = await onRequest({ env, request: new Request(q.url(), { method: q.method(), headers: { Authorization: h.authorization, ...(h['if-none-match'] ? { 'If-None-Match': h['if-none-match'] } : {}) }, ...(body ? { body } : {}) }) });
    const text = await res.text();
    log.push({ m: q.method(), status: res.status, up: (body || '').length, down: text.length, body: body && JSON.parse(body) });
    /* weak, as Cloudflare makes it when it compresses */
    return r.fulfill({ status: res.status, contentType: 'application/json', headers: { ETag: (h['x-strong'] ? '' : 'W/') + res.headers.get('ETag') }, body: text });
  });
  await ctx.addInitScript(() => { if (!localStorage.getItem('folio_token')) localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE); await page.waitForSelector('.note-card'); await page.waitForTimeout(400);
  return page;
};
const until = async (f, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
const synced = p => until(() => p.evaluate(() => JSON.parse(localStorage.getItem('folio_sync_meta') || '{}').dirty === false));
const note = (p, t) => p.locator('.note-card', { hasText: new RegExp(t + '(?!\\d)') }).first();
const write = async (p, t, text) => { await note(p, t).click(); await p.click('button[title="Edit this note"]'); const ta = p.locator('.cafe-editor-sheet textarea').last(); await ta.click(); await p.keyboard.press('Control+End'); await p.keyboard.type(text); };

console.log('--- saving');
const A = await device(); await synced(A); await A.waitForTimeout(1800); log = [];
await write(A, 'Note 3', ' hello from A');
await until(() => /hello from A/.test(server().notes.find(n => n.id === 'n3').body)); await synced(A);
let puts = log.filter(x => x.m === 'PUT');
check('an edit reaches the server', /hello from A/.test(server().notes.find(n => n.id === 'n3').body));
check('…sending the one note, not all 40', puts.every(p => (p.body.notes || []).length <= 1 && !p.body.tasks) && puts.some(p => p.body.notes?.[0].id === 'n3'), JSON.stringify(puts.map(p => [p.up, Object.keys(p.body)])));
check('…and the other notes are untouched on the server', server().notes.length === 40 && server().tasks.length === 1);

console.log('--- opening again');
log = []; await A.reload(); await A.waitForSelector('.note-card'); await synced(A); await A.waitForTimeout(500);
check('nothing new: one tiny "no change" answer, nothing uploaded', log.length === 1 && log[0].status === 304 && log[0].down === 0, JSON.stringify(log.map(x => [x.m, x.status, x.up, x.down])));
delay = 3000; await A.goto(BASE); const t0 = Date.now(); await A.waitForSelector('.note-card'); const shown = Date.now() - t0;
check('a slow network doesn\'t hold up the first screen', shown < 1500, shown + 'ms');
await synced(A); await A.waitForTimeout(3200); delay = 0;

console.log('--- two devices');
const B = await device(); await synced(B); await B.waitForTimeout(1800);
await write(B, 'Note 5', ' from B'); await until(() => /from B/.test(server().notes.find(n => n.id === 'n5').body)); await synced(B);
/* A hasn't seen B's edit; it saves its own, then must still notice B's */
await write(A, 'Note 7', ' from A'); await until(() => /from A/.test(server().notes.find(n => n.id === 'n7').body)); await synced(A);
check('both edits are on the server', /from B/.test(server().notes.find(n => n.id === 'n5').body) && /from A/.test(server().notes.find(n => n.id === 'n7').body));
await A.reload(); await A.waitForSelector('.note-card');
const local = (p, id) => p.evaluate(i => JSON.parse(localStorage.getItem('folio_v1')).notes.find(n => n.id === i)?.body || '', id);
check('saving doesn\'t hide the other device\'s edit: A picks it up', await until(async () => /from B/.test(await local(A, 'n5'))));

console.log('--- edited offline, then closed');
down = true; await write(A, 'Note 9', ' written offline'); await A.waitForTimeout(2200); await A.reload(); await A.waitForSelector('.note-card');
check('the edit is still there after closing and opening offline', /written offline/.test(await local(A, 'n9')));
down = false; await A.reload();
check('…and is sent once back online', await until(() => /written offline/.test(server().notes.find(n => n.id === 'n9').body)));
await synced(A);

console.log('--- deleting');
await note(A, 'Note 11').hover(); await note(A, 'Note 11').locator('.note-del').click();
check('a delete reaches the server', await until(() => !server().notes.some(n => n.id === 'n11') && server().notesDeleted.some(d => d.id === 'n11')));
await B.reload(); await B.waitForSelector('.note-card');
check('…and the other device', await until(() => B.evaluate(() => !JSON.parse(localStorage.getItem('folio_v1')).notes.some(n => n.id === 'n11'))));

console.log('--- the same note edited on two devices at once');
await synced(A); await synced(B); await A.waitForTimeout(1800);
await call('PUT', { notes: [{ ...server().notes.find(n => n.id === 'n13'), body: 'rewritten elsewhere', updated: Date.now() }] });
delay = 2500; await A.goto(BASE); await A.waitForSelector('.note-card'); await write(A, 'Note 13', ' typed here before the sync answered');
await A.waitForTimeout(3500); delay = 0; await until(async () => /typed here/.test(server().notes.find(n => n.id === 'n13').body), 12000);
const all = server().notes;
check('neither version is lost', /typed here/.test(all.find(n => n.id === 'n13').body) && await until(() => server().notes.some(n => n.id !== 'n13' && /rewritten elsewhere/.test(n.body))), all.length);

console.log('--- server details');
check('unchanged → 304, whether the tag came back strong or weak', (await call('GET', null, { 'If-None-Match': `"v${row.updated_at}"` })).status === 304 && (await call('GET', null, { 'If-None-Match': `W/"v${row.updated_at}"` })).status === 304);
check('a changed version downloads in full', (await (await call('GET', null, { 'If-None-Match': '"v1"' })).json()).notes.length === server().notes.length);
const r1 = await (await call('PUT', { tags: ['#x'] }, {}, `?return=merged&have=${row.updated_at}`)).json(), r2 = await (await call('PUT', { tags: ['#y'] }, {}, '?return=merged&have=1')).json();
check('the merged copy comes back only to a device that was behind', !r1.data && r2.data?.tags.includes('#x'));
check('no page errors', !errors.length, errors.join(' | '));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
