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
export const { chromium } = await loadPlaywright();
