// Cloudflare-Pages-like static server: _headers rules + default
// "Cache-Control: public, max-age=0, must-revalidate", ETag and 304s.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const ROOT = process.argv[2]; const PORT = +process.argv[3];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const rules = () => { const out = []; let cur = null;
  for (const raw of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) { cur = { pattern: raw.trim(), headers: [] }; out.push(cur); continue; }
    const i = raw.indexOf(':'); cur.headers.push([raw.slice(0, i).trim(), raw.slice(i + 1).trim()]); }
  return out; };
const match = (pat, p) => new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(p);
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  const body = fs.readFileSync(file); const etag = '"' + crypto.createHash('md5').update(body).digest('hex') + '"';
  const h = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: etag };
  for (const r of rules()) if (match(r.pattern, p) || (p === '/index.html' && match(r.pattern, '/'))) for (const [k, v] of r.headers) h[k] = v;
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, h); res.end(body);
}).listen(PORT, '127.0.0.1');
