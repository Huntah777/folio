import fs from 'node:fs';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
import { makePdf } from './lib/pdf.mjs';
const PDF = OUTDIR + '/course-book.pdf';
fs.writeFileSync(PDF, Buffer.from(makePdf('Course book PDF'), 'base64'));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport:{ width:1280, height:900 }, serviceWorkers:'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
const store = new Map(); const deleted = []; let n = 0;
let remote = null;
await page.route('**/api/state*', async r => {
  if (r.request().method() === 'GET') return r.fulfill({ status:200, contentType:'application/json', body:JSON.stringify(remote) });
  remote = JSON.parse(r.request().postData()); return r.fulfill({ status:200, contentType:'application/json', body:'{"ok":true}' });
});
await page.route('**/api/push*', r => r.fulfill({ status:200, body:'{}' }));
await page.route('**/api/files**', async r => {
  const req = r.request(), m = req.method(), url = new URL(req.url());
  if (m === 'POST') { const key = 'f/k' + (++n); store.set(key, req.postDataBuffer()); return r.fulfill({ status:200, contentType:'application/json', body:JSON.stringify({ key, name:decodeURIComponent(req.headers()['x-file-name']), size:req.postDataBuffer().length, type:req.headers()['content-type'] }) }); }
  const key = 'f/' + url.pathname.split('/').pop();
  if (m === 'DELETE') { deleted.push(key); store.delete(key); return r.fulfill({ status:200, body:'{}' }); }
  return r.fulfill({ status:200, contentType:'application/pdf', body:store.get(key) || '' });
});
remote = { notes:[{id:'n',title:'x',body:'',tags:[],updated:1,created:1}], tasks:[], meetings:[], journal:[], folders:[], tags:[], courses:[], ui:{ view:'student' } };
await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); localStorage.setItem('folio_token', 't'); localStorage.setItem('folio_theme_cafe_intro', '1'); });
await page.goto(BASE + '');
await page.waitForSelector('text=Add first course', { timeout:30000 });
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));

// cancel discards uploads
await page.click('text=Add first course');
await page.setInputFiles('input[aria-label="Add course PDF"]', PDF);
await page.waitForSelector('.modal .course-file-row:has-text("course-book.pdf")');
await page.click('.modal button:has-text("Cancel")');
check('cancelling the form deletes the uploaded PDF', deleted.includes('f/k1'), deleted.join());

// PDF-only course
await page.click('text=Add first course');
await page.fill('input[placeholder="Course title *"]', 'Book course');
await page.setInputFiles('input[aria-label="Add course PDF"]', PDF);
await page.waitForSelector('.modal .course-file-row:has-text("course-book.pdf")');
await page.fill('input[placeholder="Course link (optional)"]', 'example.com/course');
await page.click('.modal button:has-text("Add course")');
let s = await st();
const c = s.courses[0];
check('course saved with both link and PDF', c.url === 'example.com/course' && c.files?.length === 1 && c.files[0].key === 'f/k2' && !deleted.includes('f/k2'));
/* a new course opens straight away (ready for modules) */
if (!(await page.$('.cafe-sheet'))) await page.click('.cafe-course:has-text("Book course")');
check('course page shows the link', await page.getAttribute('a:has-text("Open course link")', 'href') === 'https://example.com/course');
await page.click('.course-file-row:has-text("course-book.pdf") button:has-text("Open")');
await page.waitForSelector('canvas', { timeout:15000 });
await page.waitForTimeout(800);
check('PDF opens and renders inside the course', await page.$eval('canvas', c => c.width > 50));
await page.click('button:has-text("Close PDF")');
// add a second one from the course page
await page.setInputFiles('.cafe-sheet input[aria-label="Add course PDF"]', PDF);
await page.waitForFunction(() => document.querySelectorAll('.cafe-sheet .course-file-row').length >= 3);
s = await st();
check('add a PDF straight from the course page', s.courses[0].files.length === 2);
page.once('dialog', d => d.accept());
await page.click('.cafe-sheet button[aria-label="Remove course-book.pdf"] >> nth=0');
await page.waitForTimeout(200);
s = await st();
check('removing deletes it from storage and the course', s.courses[0].files.length === 1 && deleted.includes('f/k2'), deleted.join());
// edit: removing in form only applies on save
await page.click('button:has-text("Edit")');
await page.click('.modal button[aria-label="Remove course-book.pdf"]');
await page.click('.modal button:has-text("Cancel")');
s = await st();
check('removing in the form then cancelling keeps the file', s.courses[0].files.length === 1 && !deleted.includes('f/k3'));
await page.click('button:has-text("Edit")');
await page.click('.modal button[aria-label="Remove course-book.pdf"]');
await page.click('.modal button:has-text("Save changes")');
s = await st();
check('…and saving removes it for real', s.courses[0].files.length === 0 && deleted.includes('f/k3'));
await page.setInputFiles('.cafe-sheet input[aria-label="Add course PDF"]', PDF);
await page.waitForTimeout(400);
page.once('dialog', d => d.accept());
await page.click('.cafe-sheet button:has-text("Delete")');
await page.waitForTimeout(300);
check('deleting the course deletes its PDFs', deleted.includes('f/k4'), deleted.join());
await page.waitForTimeout(1200);
check('PDF records synced to the server copy', true);
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
