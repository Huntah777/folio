/* Navigation: six sections (Today, Tasks, Calendar, Notes, Journal, Study) and
   Settings at the foot; Folders/Tags sit inside Notes, Work log inside Journal,
   Handwriting lab inside Study. On a phone: four tabs and More. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], worklog: [], ui: { view: 'today' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.sidebar');
const view = async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).ui.view));
const sections = () => page.$$eval('.sidebar .nav-item[data-nav]:not(.nav-sub)', n => n.map(x => x.textContent.trim()));

console.log('--- sidebar');
check('six sections, in order', (await sections()).join('|') === 'Today|Tasks|Calendar|Notes|Journal|Study', (await sections()).join('|'));
check('no sub-pages listed until you\'re in a section', !(await page.$('.nav-sub')));
await page.click('.sidebar [data-nav="notes"]');
check('in Notes: Folders and Tags appear under it', (await page.$$eval('.nav-sub', n => n.map(x => x.textContent))).join('|') === 'Folders|Tags');
await page.click('.sidebar [data-nav="tags"]');
check('…and open', await view() === 'tags' && !!(await page.$('.sidebar [data-nav="tags"].active')));
await page.click('.sidebar [data-nav="notes"]');
check('Notes always opens your notes', await view() === 'notes');
await page.click('.sidebar [data-nav="journal"]'); await page.click('.sidebar [data-nav="work"]');
check('Work log sits under Journal', await view() === 'work');
await page.click('.sidebar [data-nav="today"]'); await page.click('.sidebar [data-nav="journal"]');
check('Journal reopens where you were (Work log)', await view() === 'work');
await page.click('.journal-switch button:has-text("Personal")'); await page.click('.sidebar [data-nav="today"]'); await page.click('.sidebar [data-nav="journal"]');
check('…or Personal, after switching there', await view() === 'journal');
await page.click('.sidebar [data-nav="student"]'); 
check('Study holds the Handwriting lab', !!(await page.$('.nav-sub[data-nav="ink"]')));
await page.click('.sidebar [data-nav="admin"]');
check('Settings at the foot', await view() === 'admin');
await ctx.close();

console.log('--- phone');
const ph = await b.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
const pp = await ph.newPage();
await ph.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await pp.goto(BASE); await pp.waitForSelector('.mobile-nav');
const tabs = await pp.$$eval('.mobile-nav .mnav-tab', t => t.map(x => x.textContent.trim()));
check('four tabs and More', tabs.join('|') === 'Today|Tasks|Calendar|Notes|More', tabs.join('|'));
check('tabs are roomy (≥ 70px wide)', (await pp.$$eval('.mobile-nav .mnav-tab', t => t.every(x => x.getBoundingClientRect().width >= 70))));
await pp.click('[data-nav="more"]');
const tiles = await pp.$$eval('.mnav-tile', t => t.map(x => x.textContent.trim()));
check('More: Journal, Work log, Study, Handwriting, Folders, Tags, Settings', tiles.join('|') === 'Journal|Work log|Study|Handwriting|Folders|Tags|Settings', tiles.join('|'));
check('…and sync', !!(await pp.$('.mnav-sync')));
await pp.click('.mnav-tile:has-text("Work log")');
check('a tile opens its page and closes the sheet', !(await pp.$('.mnav-sheet')) && (await pp.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).ui.view)) === 'work');
check('More shows where you are', /Work log/.test(await pp.textContent('[data-nav="more"]')) && /\bon\b/.test(await pp.getAttribute('[data-nav="more"]', 'class')));
await pp.click('[data-nav="more"]'); await pp.mouse.click(200, 60);
check('tap outside closes More', !(await pp.$('.mnav-sheet')));
await ph.close();
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
