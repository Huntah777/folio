/* Static server for the repo that applies _headers the way Cloudflare Pages
   does (path rules, * wildcard), so tests run under the real Content-Security-Policy.
   Usage: node tests/lib/server.mjs [port] */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';
const PORT = Number(process.argv[2] || process.env.FOLIO_TEST_PORT || 8787);
const rules = [];
let cur = null;
for (const raw of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) {
  if (!raw.trim() || raw.trim().startsWith('#')) continue;
  if (!/^\s/.test(raw)) { cur = { pattern: raw.trim(), headers: [] }; rules.push(cur); continue; }
  const i = raw.indexOf(':'); cur.headers.push([raw.slice(0, i).trim(), raw.slice(i + 1).trim()]);
}
const match = (pat, p) => new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(p);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
  for (const r of rules) if (match(r.pattern, p) || (p === '/index.html' && match(r.pattern, '/'))) for (const [k, v] of r.headers) headers[k] = v;
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('folio test server on', PORT));
