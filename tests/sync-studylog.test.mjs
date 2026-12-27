import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
import { pathToFileURL } from 'node:url';

let fails = 0;
const check = (label, ok) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label); };

/* ---------- server: functions/api/state.js mergeState ---------- */
const { mergeState } = await import(fileUrl('functions/api/state.js'));
const A = { '2026-01-10': { secs: 2400, sessions: 2, byCourse: { a: 2400 } }, '2026-01-09': { secs: 900, sessions: 1, byCourse: { b: 900 } } };
const B = { '2026-01-10': { secs: 900, sessions: 1, byCourse: { a: 600, c: 300 } }, '2026-01-08': { secs: 1500, sessions: 1, byCourse: { b: 1500 } } };
let out = mergeState({ studyLog: B }, { studyLog: A }).studyLog;       // existing=B on server, incoming=A from an offline device
check('server: never loses logged time (a: 2400 kept over 600)', out?.['2026-01-10']?.byCourse?.a === 2400);
check('server: keeps days only one side has', out?.['2026-01-09']?.byCourse?.b === 900 && out?.['2026-01-08']?.byCourse?.b === 1500);
check('server: keeps courses only one side has (c: 300)', out?.['2026-01-10']?.byCourse?.c === 300);
check('server: day total covers every course (2700) and sessions never shrink (2)', out?.['2026-01-10']?.secs === 2700 && out?.['2026-01-10']?.sessions === 2);
const canon = v => (v && typeof v === 'object') ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
check('server: merge is symmetric (same data either way round)', JSON.stringify(canon(mergeState({ studyLog: A }, { studyLog: B }).studyLog)) === JSON.stringify(canon(out)));
check('server: idempotent', JSON.stringify(canon(mergeState({ studyLog: out }, { studyLog: out }).studyLog)) === JSON.stringify(canon(out)));
check('server: one side missing → other side kept', mergeState({}, { studyLog: A }).studyLog?.['2026-01-10']?.secs === 2400 && mergeState({ studyLog: A }, {}).studyLog?.['2026-01-10']?.secs === 2400);
check('server: no studyLog on either side stays absent/empty without crashing', (() => { try { const r = mergeState({}, {}); return !r.studyLog || Object.keys(r.studyLog).length === 0; } catch { return false; } })());

/* ---------- client: App.mergeState on load, with a mocked /api/state ---------- */
const browser = await chromium.launch();
async function clientRun(label, localLog, remoteLog) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'UTC' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  let putBody = null;
  const note = { id: 'n1', title: 'n', body: '', updated: 1, created: 1, tags: [] };
  await page.route('**/api/state*', async route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', headers: { ETag: '"v1"' }, body: JSON.stringify({ notes: [note], courses: [], studyLog: remoteLog, ui: { view: 'student' } }) });
    if (req.method() === 'PUT') { putBody = { ...putBody, ...JSON.parse(req.postData()) }; return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    return route.continue();
  });
  await page.route('**/api/push*', r => r.fulfill({ status: 200, body: '{}' }));
  await ctx.addInitScript(([local]) => {
    localStorage.setItem('folio_token', 'test-token');
    localStorage.setItem('folio_v1', JSON.stringify({ notes: [{ id: 'n1', title: 'n', body: '', updated: 1, created: 1, tags: [] }], courses: [], studyLog: local, ui: { view: 'student' } }));
  }, [localLog]);
  await page.goto(BASE + '?view=student');
  await page.waitForSelector('text=Student Hub', { timeout: 30000 });
  await page.waitForTimeout(1500);
  check(`client (${label}): app loaded and pushed merged state`, !!putBody);
  await ctx.close();
  return { putBody, errors };
}
let r = await clientRun('offline-ahead', A, B);
check('client: offline device keeps its newer time after syncing (a: 2400, not 600)', r.putBody?.studyLog?.['2026-01-10']?.byCourse?.a === 2400);
check('client: union of days from both sides', r.putBody?.studyLog?.['2026-01-09']?.byCourse?.b === 900 && r.putBody?.studyLog?.['2026-01-08']?.byCourse?.b === 1500);
check('client: no page errors', r.errors.length === 0);
r = await clientRun('remote-ahead', B, A);
check('client: remote that is ahead still wins where larger (a: 2400)', r.putBody?.studyLog?.['2026-01-10']?.byCourse?.a === 2400);
r = await clientRun('no-local-log', undefined, A);
check('client: first sync with no local log takes the remote log', r.putBody?.studyLog?.['2026-01-10']?.byCourse?.a === 2400);
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
