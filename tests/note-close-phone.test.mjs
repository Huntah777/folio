/* Closing a note on a phone: the tab's × is a thumb-sized round button, and a
   big "Close" button sits at the top right next to "‹ Notes". Closing moves
   to the next open note, and the last one goes back to the list. On a desktop
   with a mouse the tab's × stays small. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const N = (id, title) => ({ id, emoji: '📝', title, body: 'Some text for ' + title, tags: [], links: [], images: [], files: [], created: 1, updated: 1 });
const seed = { notes: [N('n1', 'Git'), N('n2', 'Docker')], journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'notes' } };
const b = await chromium.launch();
const errors = [];
const open = async opts => {
  const ctx = await b.newContext({ serviceWorkers: 'block', ...opts });
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE); await page.waitForSelector('.main');
  return page;
};
const box = (page, sel) => page.locator(sel).first().boundingBox();

console.log('--- phone');
let page = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
for (const t of ['Docker', 'Git']) {
  if (await page.$('button[aria-label="Close note"]')) await page.click('button:has-text("Notes") >> nth=0');
  await page.locator(`.main >> text=${t}`).last().click();
  await page.waitForSelector('button[aria-label="Close note"]');
}
let x = await box(page, 'button[aria-label="Close Git"]');
check('the tab\'s × is thumb-sized (≥ 32px)', x && x.width >= 32 && x.height >= 32, JSON.stringify(x));
let c = await box(page, 'button[aria-label="Close note"]');
check('a big Close button sits top right', c && c.height >= 40 && c.x + c.width > 340, JSON.stringify(c));
check('both notes are open as tabs', !!(await page.$('button[aria-label="Close Docker"]')));
await page.tap('button[aria-label="Close note"]');
await page.waitForTimeout(150);
check('Close shuts the note you\'re on and shows the next one', !(await page.$('button[aria-label="Close Git"]')) && !!(await page.$('button[aria-label="Close Docker"]')) && !!(await page.$('button[aria-label="Close note"]')));
await page.tap('button[aria-label="Close Docker"]');
await page.waitForTimeout(150);
check('closing the last one goes back to the list', !(await page.$('button[aria-label="Close note"]')) && !!(await page.$('input[placeholder^="Search notes"]')));
await page.context().close();

console.log('--- desktop with a mouse');
page = await open({ viewport: { width: 1280, height: 900 } });
await page.locator('.main >> text=Git').first().click();
await page.waitForSelector('button[aria-label="Close Git"]');
x = await box(page, 'button[aria-label="Close Git"]');
check('on a desktop the tab\'s × stays small', x && x.width <= 18, JSON.stringify(x));
check('…and there\'s no extra Close button', !(await page.$('button[aria-label="Close note"]')));
await page.click('button[aria-label="Close Git"]');
await page.waitForTimeout(150);
check('…and it still closes the tab', !(await page.$('button[aria-label="Close Git"]')));
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
