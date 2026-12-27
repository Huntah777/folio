/* Shared by every test: where the repo is, where the app is served, where
   screenshots go, and Playwright's chromium (resolved however it's installed). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

export const ROOT   = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT   = Number(process.env.FOLIO_TEST_PORT || 8787);
export const BASE   = process.env.FOLIO_TEST_URL || `http://127.0.0.1:${PORT}/`;
export const OUTDIR = process.env.FOLIO_TEST_OUT || path.join(ROOT, 'tests', '.output');
fs.mkdirSync(OUTDIR, { recursive: true });
export const fileUrl = rel => pathToFileURL(path.join(ROOT, rel)).href;

async function loadPlaywright() {
  try { const m = await import('playwright'); return m.default?.chromium ? m.default : m; } catch {}
  try { return createRequire(import.meta.url)('playwright'); } catch {}
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch {}
  throw new Error('Playwright not found — run `npm install` (it is a devDependency), then `npx playwright install chromium`.');
}
const { chromium: base } = await loadPlaywright();

/* Tests run with Reduce Motion unless they ask otherwise. Many skip hours ahead
   on a fake clock, which stops for a real few milliseconds at every animation
   frame, so a moving scene would triple their time. living-scene.test.mjs covers
   motion itself; FOLIO_TEST_MOTION=1 runs everything with it on. */
const calm = o => process.env.FOLIO_TEST_MOTION ? o : { reducedMotion: 'reduce', ...o };
export const chromium = new Proxy(base, {
  get(target, key) {
    if (key !== 'launch') { const v = target[key]; return typeof v === 'function' ? v.bind(target) : v; }
    return async opts => {
      const browser = await target.launch(opts);
      for (const m of ['newContext', 'newPage']) { const make = browser[m].bind(browser); browser[m] = o => make(calm(o)); }
      return browser;
    };
  },
});
