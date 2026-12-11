/* Runs Folio's browser tests: `npm test` (all) or `npm test -- archive tag` (names containing those words).
   Starts the local CSP server if nothing is listening, runs the *.test.mjs
   files several at a time (FOLIO_TEST_JOBS, default: CPU cores, max 4 —
   FOLIO_TEST_JOBS=1 for one at a time), slowest first using the times from the
   last run, and prints a summary. Exit code 1 if anything failed.
   Needs: `npm install` and `npx playwright install chromium` (first time only). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.FOLIO_TEST_PORT || 8787);
const filters = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.test.mjs')).sort()
  .filter(f => !filters.length || filters.some(w => f.includes(w)));
if (!files.length) { console.log('no tests match', filters.join(' ')); process.exit(1); }

const up = () => fetch(`http://127.0.0.1:${PORT}/`).then(r => r.ok).catch(() => false);
let server = null;
if (!(await up())) {
  server = spawn(process.execPath, [path.join(DIR, 'lib/server.mjs'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 100));
}

const run = f => new Promise(res => {
  const t0 = Date.now(); let out = '';
  const p = spawn(process.execPath, [path.join(DIR, f)], { cwd: DIR, env: { ...process.env, FOLIO_TEST_PORT: String(PORT) } });
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => res({ f, code, out, secs: Math.round((Date.now() - t0) / 1000) }));
});
/* slowest first, so the long ones aren't left running alone at the end */
const TIMES = path.join(DIR, '.output', 'timings.json');
let times = {}; try { times = JSON.parse(fs.readFileSync(TIMES, 'utf8')); } catch {}
const queue = [...files].sort((a, b) => (times[b] ?? 30) - (times[a] ?? 30));
const JOBS = Math.max(1, Number(process.env.FOLIO_TEST_JOBS) || Math.min(4, os.availableParallelism?.() || os.cpus().length));
const t0 = Date.now();
const results = [];
const report = r => {
  const pass = (r.out.match(/^PASS /gm) || []).length, fail = (r.out.match(/^FAIL /gm) || []).length;
  const ok = r.code === 0 && fail === 0;
  console.log(`${r.f.replace('.test.mjs', '').padEnd(22)} ${ok ? 'ok  ' : 'FAIL'} ${String(pass).padStart(3)} passed${fail ? `, ${fail} failed` : ''} · ${r.secs}s`);
  if (!ok) console.log(r.out.split('\n').filter(l => /^FAIL|Error|ISSUE/.test(l)).slice(0, 12).map(l => '    ' + l).join('\n') || r.out.slice(-1500));
  results.push({ f: r.f, ok });
  times[r.f] = r.secs;
};
await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
  while (queue.length) report(await run(queue.shift()));
}));
try { fs.mkdirSync(path.dirname(TIMES), { recursive: true }); fs.writeFileSync(TIMES, JSON.stringify(times, null, 1)); } catch {}
server?.kill();
const bad = results.filter(x => !x.ok);
const took = Math.round((Date.now() - t0) / 1000);
console.log(bad.length ? `\n${bad.length} of ${results.length} test files failed (${bad.map(x => x.f.replace('.test.mjs', '')).join(', ')}) · ${took}s`
  : `\nall ${results.length} test files passed · ${took}s with ${JOBS} at a time`);
process.exit(bad.length ? 1 : 0);
