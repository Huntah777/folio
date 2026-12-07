import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/env.mjs';

const SERVER = ROOT + '/functions/api/state.js';
const CLIENT = ROOT + '/src/app.jsx';
const { mergeState, onRequest } = await import(pathToFileURL(SERVER).href);

let fails = 0;
const check = (label, ok, detail) => { if (!ok) { fails++; } console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok && detail) console.log('     ' + detail); };

const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;
const T0 = NOW - 10 * DAY;                         // base for "recent" timestamps (well inside the 90-day tombstone TTL)
const course = (id, updated, title) => ({ id, title: title ?? `${id}@${updated}`, updated, created: 1, modules: [], assignments: [] });
const tomb = (id, deletedAt) => ({ id, deletedAt });
const ids = a => (a || []).map(x => x.id).sort();
const byId = (a, id) => (a || []).find(x => x.id === id);

console.log('--- unit: realistic ways devices disagree');
{ // U1: a stale device pushing must not drop a course another device added
  const existing = { courses: [course('X', T0 + 100), course('Y', T0 + 100)] };
  const incoming = { courses: [course('Y', T0 + 100)] };                       // stale: never heard of X
  const out = mergeState(existing, incoming);
  check('stale push does not drop a course added on another device', JSON.stringify(ids(out.courses)) === '["X","Y"]', `got ${JSON.stringify(ids(out.courses))}`);
}
{ // U2: concurrent edits to different courses both survive; newer version of the same course wins
  const existing = { courses: [course('X', T0 + 300, 'X edited on iPad'), course('Y', T0 + 100)] };
  const incoming = { courses: [course('X', T0 + 200, 'X stale on phone'), course('Y', T0 + 400, 'Y edited on phone')] };
  const out = mergeState(existing, incoming);
  check('edits to different courses on two devices both survive', byId(out.courses, 'X')?.title === 'X edited on iPad' && byId(out.courses, 'Y')?.title === 'Y edited on phone', JSON.stringify(out.courses.map(c => c.title)));
}
{ // U3: same course, incoming newer wins
  const out = mergeState({ courses: [course('X', T0 + 100, 'old')] }, { courses: [course('X', T0 + 200, 'new')] });
  check('same course: newer incoming edit wins', byId(out.courses, 'X')?.title === 'new');
}
{ // U4: exact tie → incoming (the pushing device) wins, same convention as the client
  const out = mergeState({ courses: [course('X', T0 + 100, 'existing')] }, { courses: [course('X', T0 + 100, 'incoming')] });
  check('exact tie: incoming wins (matches client "local wins ties")', byId(out.courses, 'X')?.title === 'incoming');
}
{ // U5: a delete propagates and its tombstone is kept
  const out = mergeState({ courses: [course('X', T0 + 300)], coursesDeleted: [] }, { courses: [], coursesDeleted: [tomb('X', T0 + 500)] });
  check('delete propagates: course gone, tombstone kept', !byId(out.courses, 'X') && !!byId(out.coursesDeleted, 'X'));
}
{ // U6: a stale device cannot resurrect a deleted course
  const out = mergeState({ courses: [], coursesDeleted: [tomb('X', T0 + 500)] }, { courses: [course('X', T0 + 300)], coursesDeleted: [] });
  check('stale device cannot resurrect a deleted course', !byId(out.courses, 'X') && !!byId(out.coursesDeleted, 'X'), `courses=${JSON.stringify(ids(out.courses))} tombs=${JSON.stringify(ids(out.coursesDeleted))}`);
}
{ // U7: an edit newer than the delete restores it (same last-write-wins as notes)
  const out = mergeState({ courses: [], coursesDeleted: [tomb('X', T0 + 500)] }, { courses: [course('X', T0 + 600)], coursesDeleted: [] });
  check('edit newer than the delete restores the course (LWW, like notes)', !!byId(out.courses, 'X') && !byId(out.coursesDeleted, 'X'));
}
{ // U8: item vs tombstone exact tie → tombstone wins
  const out = mergeState({ courses: [course('X', T0 + 500)], coursesDeleted: [] }, { courses: [], coursesDeleted: [tomb('X', T0 + 500)] });
  check('item/tombstone tie: tombstone wins', !byId(out.courses, 'X') && !!byId(out.coursesDeleted, 'X'));
}
{ // U9: tombstone TTL
  const old = mergeState({}, { courses: [], coursesDeleted: [tomb('X', NOW - 100 * DAY)] }, NOW);
  const recent = mergeState({}, { courses: [], coursesDeleted: [tomb('Y', NOW - 80 * DAY)] }, NOW);
  check('tombstone older than 90 days is dropped, 80 days kept', !byId(old.coursesDeleted, 'X') && !!byId(recent.coursesDeleted, 'Y'));
}
{ // U10: missing keys on either side
  let ok = true, detail = '';
  try {
    const a = mergeState({ courses: [course('X', T0 + 1)], coursesDeleted: [tomb('Z', T0 + 2)] }, {});               // client with no course keys (older app)
    const b = mergeState({}, { courses: [course('X', T0 + 1)] });
    const c = mergeState({}, {});
    ok = JSON.stringify(ids(a.courses)) === '["X"]' && JSON.stringify(ids(a.coursesDeleted)) === '["Z"]' && JSON.stringify(ids(b.courses)) === '["X"]' && Array.isArray(c.courses) && Array.isArray(c.coursesDeleted);
    detail = JSON.stringify({ a, b, c }).slice(0, 200);
  } catch (e) { ok = false; detail = String(e); }
  check('missing course keys on either side: nothing lost, no crash, output always has arrays', ok, detail);
}
{ // U11: other collections unchanged
  const out = mergeState({ notes: [{ id: 'n1', updated: T0 + 5, title: 'keep' }], tasks: [], meetings: [], journal: [] }, { notes: [], notesDeleted: [] });
  check('notes still merge as before (existing note survives an empty push)', !!byId(out.notes, 'n1'));
}

console.log('--- parity: server vs the app\'s own mergeById (extracted from index.html)');
const html = fs.readFileSync(CLIENT, 'utf8');
const mb = html.match(/const TOMBSTONE_TTL_MS = [^\n]*\nfunction mergeById[\s\S]*?\n}\n/);
const { mergeById } = vm.runInNewContext(`${mb[0]}\n({ mergeById })`, { Date });
const clientList = vm.runInNewContext(html.match(/const TOMBSTONE_COLLECTIONS = (\[[^\]]*\]);/)[1]);
const serverList = vm.runInNewContext(fs.readFileSync(SERVER, 'utf8').match(/const TOMBSTONED = (\[[^\]]*\]);/)[1]);
check('server TOMBSTONED list matches the app\'s TOMBSTONE_COLLECTIONS', JSON.stringify([...clientList].sort()) === JSON.stringify([...serverList].sort()),
  `client=${JSON.stringify(clientList)} server=${JSON.stringify(serverList)}`);
{
  let seed = 12345;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const IDS = ['a', 'b', 'c', 'd'];
  const side = () => {
    const courses = [], tombs = [];
    for (const id of IDS) {
      const r = rnd();
      if (r < 0.45) courses.push({ ...course(id, T0 + pick([0, 1, 2, 3, 4, 5]) * 1000), tag: rnd().toString(36).slice(2, 6) });
      else if (r < 0.7) tombs.push(tomb(id, T0 + pick([0, 1, 2, 3, 4, 5]) * 1000));
      if (rnd() < 0.15) tombs.push(tomb(id, T0 + pick([0, 1, 2, 3, 4, 5]) * 1000));     // sometimes both an item and a tombstone for the same id
    }
    return { courses, coursesDeleted: tombs };
  };
  const canon = (a) => JSON.stringify([...a].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : JSON.stringify(x) < JSON.stringify(y) ? -1 : 1)));
  let mismatches = 0, first = null;
  const N = 600;
  for (let i = 0; i < N; i++) {
    const existing = side(), incoming = side();
    const s = mergeState(existing, incoming);
    // server (existing, incoming) ≙ client (remote = existing, local = incoming)
    const c = mergeById(incoming.courses, existing.courses, incoming.coursesDeleted, existing.coursesDeleted);
    if (canon(s.courses || []) !== canon(c.items) || canon(s.coursesDeleted || []) !== canon(c.tombstones)) {
      mismatches++; if (!first) first = { existing, incoming, server: { courses: s.courses, coursesDeleted: s.coursesDeleted }, client: c };
    }
  }
  check(`server and client merge identically on ${N} random course states`, mismatches === 0, first ? `${mismatches} mismatches; first: ${JSON.stringify(first).slice(0, 400)}` : '');
}
/* The same parity check for every other per-item synced collection (they all
   use the same merge; this catches one being dropped from either list). */
{
  let seed = 777;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const canon = (a) => JSON.stringify([...a].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : JSON.stringify(x) < JSON.stringify(y) ? -1 : 1)));
  const COLLS = [...serverList].filter(k => k !== 'courses');
  const failures = [];
  for (const key of COLLS) {
    let bad = 0;
    for (let i = 0; i < 200; i++) {
      const side = () => {
        const items = [], tombs = [];
        for (const id of ['a', 'b', 'c']) {
          const r = rnd();
          if (r < 0.5) items.push({ id, updated: T0 + pick([0, 1, 2, 3]) * 1000, v: rnd().toString(36).slice(2, 6), subtasks: [] });
          else if (r < 0.75) tombs.push({ id, deletedAt: T0 + pick([0, 1, 2, 3]) * 1000 });
        }
        return { [key]: items, [key + 'Deleted']: tombs };
      };
      const ex = side(), inc = side();
      const sv = mergeState(ex, inc);
      const c = mergeById(inc[key], ex[key], inc[key + 'Deleted'], ex[key + 'Deleted']);
      if (canon(sv[key] || []) !== canon(c.items) || canon(sv[key + 'Deleted'] || []) !== canon(c.tombstones)) bad++;
    }
    if (bad) failures.push(`${key}: ${bad}`);
  }
  check(`server and client merge identically for ${COLLS.join(', ')} (200 random states each)`, failures.length === 0, failures.join('; '));
  check('flashcards and the work log are synced per item', serverList.includes('flashcards') && serverList.includes('worklog'));
}

console.log('--- end to end: the real PUT/GET handler with an in-memory D1');
function fakeDB(initial) {
  let row = initial ? { data: JSON.stringify(initial), updated_at: 1 } : null;
  return {
    prepare(sql) {
      return {
        first: async () => (row ? { ...row } : null),
        bind: (...args) => ({
          run: async () => {
            if (/^\s*INSERT/i.test(sql)) { row = { data: args[0], updated_at: args[1] }; return { meta: { changes: 1 } }; }
            if (/^\s*UPDATE/i.test(sql)) { const [data, now, expected] = args; if (row && row.updated_at === expected) { row = { data, updated_at: now }; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; }
            throw new Error('unexpected sql: ' + sql);
          },
        }),
      };
    },
  };
}
const TOKEN = 'test-token';
const call = (env, method, body, qs = '', token = TOKEN) => onRequest({
  request: new Request('https://folio.test/api/state' + qs, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }),
  env,
});
{
  const env = { DB: fakeDB(null), SYNC_TOKEN: TOKEN };
  const r0 = await call(env, 'PUT', { courses: [course('X', T0 + 100)], coursesDeleted: [] });                  // first-ever push (INSERT path)
  check('first push stores the course (INSERT path)', r0.status === 200 && ids((await (await call(env, 'GET')).json()).courses).join() === 'X');
  // Device B has never seen X and pushes an edit to its own course Y
  const r1 = await call(env, 'PUT', { courses: [course('Y', T0 + 150)], coursesDeleted: [] }, '?return=merged');
  const merged = (await r1.json()).data;
  const stored = await (await call(env, 'GET')).json();
  check('stale device\'s push keeps X on the server and in the echoed merge', JSON.stringify(ids(stored.courses)) === '["X","Y"]' && JSON.stringify(ids(merged.courses)) === '["X","Y"]', JSON.stringify({ stored: ids(stored.courses), merged: ids(merged.courses) }));
  // A edits X; stale B ticks something on Y while still holding the old X
  await call(env, 'PUT', { courses: [course('X', T0 + 300, 'X edited on iPad'), course('Y', T0 + 150)], coursesDeleted: [] });
  await call(env, 'PUT', { courses: [course('X', T0 + 100), course('Y', T0 + 400, 'Y ticked on phone')], coursesDeleted: [] });
  const s2 = await (await call(env, 'GET')).json();
  check('both devices\' edits to different courses survive end to end', byId(s2.courses, 'X')?.title === 'X edited on iPad' && byId(s2.courses, 'Y')?.title === 'Y ticked on phone', JSON.stringify(s2.courses.map(c => c.title)));
  // A deletes X; stale B pushes the old X back
  await call(env, 'PUT', { courses: [course('Y', T0 + 400)], coursesDeleted: [tomb('X', T0 + 600)] });
  await call(env, 'PUT', { courses: [course('X', T0 + 100), course('Y', T0 + 400)], coursesDeleted: [] });
  const s3 = await (await call(env, 'GET')).json();
  check('a deleted course stays deleted when a stale device pushes it back', !byId(s3.courses, 'X') && !!byId(s3.coursesDeleted, 'X'), JSON.stringify({ courses: ids(s3.courses), tombs: ids(s3.coursesDeleted) }));
  check('missing or wrong token is rejected (401)', (await call(env, 'GET', null, '', 'nope')).status === 401 && (await onRequest({ request: new Request('https://folio.test/api/state'), env })).status === 401);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
