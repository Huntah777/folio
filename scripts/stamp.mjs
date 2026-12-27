/* Stamps ids into index.html and sw.js after a build (`npm run build` does both).

   Why: the app's own files are always served at the same paths, so a
   service-worker cache or the browser's HTTP/memory cache (iOS especially)
   could keep handing back an old /app.js after a deploy. Each build now
   references /app.js?v=<id> (and app.css / boot.js) — a new deploy means
   new URLs, which no cache can answer with stale content — and the id is
   written into sw.js, so every deploy is also a new service worker.

   Libraries and fonts get an id of their own, made from their contents: a
   deploy that doesn't touch them leaves it alone, and installed copies keep
   the ones they have instead of downloading them again. */
import fs from 'node:fs';
import crypto from 'node:crypto';

const APP = ['app.js', 'boot.js', 'app.css'];
const URLS = /(\/(?:app\.js|boot\.js|app\.css|vendor\.js))\?v=[0-9a-f]+/g;
const strip = s => s.replace(URLS, '$1');
const sha = () => crypto.createHash('sha256');
const short = h => h.digest('hex').slice(0, 10);

const st = sha();
st.update(fs.readFileSync('vendor.js'));
for (const dir of ['vendor', 'fonts']) for (const f of fs.readdirSync(dir).sort()) st.update(f).update(fs.readFileSync(`${dir}/${f}`));
const staticId = short(st);

const index = fs.readFileSync('index.html', 'utf8');
const h = sha();
for (const f of APP) h.update(fs.readFileSync(f));
h.update(strip(index)).update(staticId);
const id = short(h);

const stampUrls = s => strip(s)
  .replace(/(\/(?:app\.js|boot\.js|app\.css))(?=["'])/g, `$1?v=${id}`)
  .replace(/(\/vendor\.js)(?=["'])/g, `$1?v=${staticId}`);
fs.writeFileSync('index.html', stampUrls(index));

let sw = fs.readFileSync('sw.js', 'utf8');
sw = stampUrls(sw)
  .replace(/const BUILD = '[^']*';/, `const BUILD = '${id}';`)
  .replace(/const STATIC_ID = '[^']*';/, `const STATIC_ID = '${staticId}';`);
fs.writeFileSync('sw.js', sw);
console.log('build', id, '· libraries', staticId);
