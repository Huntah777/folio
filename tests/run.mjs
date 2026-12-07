/* Runs Folio's browser tests: `npm test` (all) or `npm test -- archive tag` (names containing those words).
   Starts the local CSP server if nothing is listening, runs each *.test.mjs in
   turn, and prints a summary. Exit code 1 if anything failed.
   Needs: `npm install` and `npx playwright install chromium` (first time only). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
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
const results = [];
for (const f of files) {
  process.stdout.write(`${f.replace('.test.mjs', '').padEnd(22)} `);
  const r = await run(f);
  const pass = (r.out.match(/^PASS /gm) || []).length, fail = (r.out.match(/^FAIL /gm) || []).length;
  const ok = r.code === 0 && fail === 0;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${String(pass).padStart(3)} passed${fail ? `, ${fail} failed` : ''} · ${r.secs}s`);
  if (!ok) console.log(r.out.split('\n').filter(l => /^FAIL|Error|ISSUE/.test(l)).slice(0, 12).map(l => '    ' + l).join('\n') || r.out.slice(-1500));
  results.push(ok);
}
server?.kill();
const bad = results.filter(x => !x).length;
console.log(bad ? `\n${bad} of ${results.length} test files failed` : `\nall ${results.length} test files passed`);
process.exit(bad ? 1 : 0);
