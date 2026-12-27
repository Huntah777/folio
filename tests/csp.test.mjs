// Every page + risky features under the real CSP; plus XSS attempts.
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
import { makePdf } from './lib/pdf.mjs';
let fails = 0;
const check = (label, ok, detail) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (!ok && detail ? `  (${detail})` : '')); };

// a tiny valid PDF with one line of text

const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const now = Date.now();
const seed = {
  notes: [
    { id: 'n1', emoji: '📖', title: 'Code note', body: '# Heading\n\nText <img src=x onerror="window.__pwnedMd=1"> and <script>window.__pwnedMd=2</script>\n\n```python\nprint("hi")\n```', tags: ['#ideas'], links: [], images: [], files: [], created: now, updated: now },
  ],
  tasks: [{ id: 't1', title: 'Task', done: false, priority: 'high', due: key(0), tags: [], subtasks: [], created: now, updated: now }],
  meetings: [], journal: [], folders: [], tags: ['#ideas'],
  courses: [{ id: 'c1', emoji: '📚', title: 'Evil course', url: 'javascript:window.__pwnedCourse=1', startDate: key(-1), endDate: key(9), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 },
            { id: 'c2', emoji: '📚', title: 'Good course', url: 'example.com/learn', startDate: key(-1), endDate: key(9), status: 'active', color: 'blue', modules: [], assignments: [], notes: '', created: 1, updated: 1 }],
  banners: {},
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (/Refused to|Content Security Policy/i.test(m.text())) errors.push('console: ' + m.text().slice(0, 160)); });
await ctx.addInitScript(s => {
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ← ${e.blockedURI || 'inline'} ${e.sample || ''}`.trim()));
  if (sessionStorage.getItem('seeded')) return;
  localStorage.setItem('folio_v1', JSON.stringify({ ...s, coursesDeleted: [], ui: { view: 'today' } }));
  localStorage.setItem('folio_theme', 'cafe'); localStorage.setItem('folio_theme_cafe_intro', '1');
  sessionStorage.setItem('seeded', '1');
}, seed);

await page.goto(BASE + '');
await page.waitForSelector('.main', { timeout: 30000 });
const csp = () => page.evaluate(() => window.__csp.slice());
check('CSP header is enforced on the page', (await page.evaluate(async () => (await fetch('/')).headers.get('content-security-policy') || '')).includes("script-src 'self'"));
check('no in-browser Babel, app comes from /app.js', await page.evaluate(() => !window.Babel && !!document.querySelector('script[src^="/app.js?v="]')));

// every page renders under the CSP
for (const label of ['Today', 'Notes', 'Journal', 'Tasks', 'Calendar', 'Tags', 'Folders', 'Student', 'Admin']) {
  await go(page, label);
  await page.waitForTimeout(350);
}
check('all pages render with no CSP violations', (await csp()).length === 0, (await csp()).join(' | '));

// features most likely to trip a strict CSP
await go(page, 'Notes');
await page.click('.note-card:has-text("Code note")');
await page.waitForTimeout(500);
check('Prism highlighting works', (await page.$$('.cafe-editor-sheet code .token')).length > 0);
check('HTML typed into a note is shown as text, not run', await page.evaluate(() => !window.__pwnedMd) && !!(await page.$('.md-view >> text=<img src=x onerror')));
const svgLen = await page.evaluate(async () => (await renderMermaid('graph TD; A[Start]-->B[Café]', 'csp1')).length);
check('Mermaid renders a diagram', svgLen > 500, String(svgLen));
const pdfText = await page.evaluate(async b64 => {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const r = await extractPdfText(bytes.buffer);
  return typeof r === 'string' ? r : JSON.stringify(r);
}, makePdf('Hello Folio PDF'));
check('pdf.js reads a PDF (worker loads, no eval)', /Hello Folio PDF/.test(pdfText), pdfText.slice(0, 120));
check('styles are compiled ahead of time (no Tailwind in the browser) and apply', await page.evaluate(() => !window.tailwind && !!document.querySelector('link[href^="/app.css?v="]') && getComputedStyle(document.body).margin === '0px'));
check('fonts come from Folio itself', await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some(f => /Manrope/.test(f.family) && f.status === 'loaded') && !performance.getEntriesByType('resource').some(r => /google|gstatic/.test(r.name)); }));
check('features ran with no CSP violations', (await csp()).length === 0, (await csp()).join(' | '));

// the strict policy blocks injected script outright
const injected = await page.evaluate(async () => {
  const s = document.createElement('script'); s.textContent = 'window.__pwnedInline = 1'; document.body.appendChild(s);
  const d = document.createElement('div'); d.innerHTML = '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" onerror="window.__pwnedAttr=1" onload="window.__pwnedAttr=1">'; document.body.appendChild(d);
  const a = document.createElement('a'); a.href = 'javascript:window.__pwnedHref=1'; document.body.appendChild(a); a.click();
  await new Promise(r => setTimeout(r, 400));
  return { inline: !!window.__pwnedInline, attr: !!window.__pwnedAttr, href: !!window.__pwnedHref };
});
check('injected <script> is blocked', !injected.inline);
check('injected onerror/onload handler is blocked', !injected.attr);
check('injected javascript: link is blocked', !injected.href);
check('…and each attempt was reported as a violation', (await csp()).length >= 2, (await csp()).join(' | '));

// course links: javascript: dropped, bare domains fixed up
await go(page, 'Student');
await page.click('.cafe-course:has-text("Evil course")');
check('javascript: course URL gets no link at all', !(await page.$('a:has-text("Open course link")')));
await page.click('button:has-text("Courses")');
await page.click('.cafe-course:has-text("Good course")');
check('bare domain becomes an https link', await page.getAttribute('a:has-text("Open course link")', 'href') === 'https://example.com/learn');

// helpers
const h = await page.evaluate(() => ({
  js: safeTypedUrl('javascript:alert(1)'), data: safeTypedUrl('data:text/html,<script>x</script>'),
  css: cssUrl('https://x.test/a.jpg") ; background:red; ("'), cssBad: cssUrl('javascript:alert(1)'),
  img: safeImageSrc('data:image/png;base64,AAAA'), imgBad: safeImageSrc('data:text/html;base64,AAAA'),
}));
check('safeTypedUrl drops javascript: and data:', h.js === null && h.data === null);
check('cssUrl escapes quotes and refuses non-image schemes', h.css && !h.css.slice(5, -2).includes('"') && h.cssBad === null);
check('safeImageSrc allows data:image only', !!h.img && h.imgBad === null);

const unexpected = errors.filter(e => !/(Refused to (execute inline script|execute inline event handler|run the JavaScript URL)|(Executing inline script|Executing inline event handler|Running the JavaScript URL) violates)/.test(e));
check('no page errors (apart from the deliberately blocked injections)', unexpected.length === 0, unexpected.join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
