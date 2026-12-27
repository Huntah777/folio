/* The painted Ambience scenes and Today's day arc. The scene moves while you're
   active and must come to a complete stop afterwards: an open page left alone
   asks for no animation frames at all. Also: Reduce Motion, the "Living scene"
   switch, the lights during focus, and the chalk line through a finished task. */
import { chromium, BASE } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d !== undefined ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const d0 = new Date(), today = `${d0.getFullYear()}-${p2(d0.getMonth() + 1)}-${p2(d0.getDate())}`;
const seed = { notes: [{ id: 'n', title: 'n', body: 'b', tags: [], created: 1, updated: 1 }], journal: [], folders: [], tags: [], courses: [], coursesDeleted: [],
  tasks: [{ id: 't1', title: 'First', due: today, done: false, priority: 'none', tags: [], subtasks: [], created: 1, updated: 1 },
    { id: 't2', title: 'Second', due: today, done: false, priority: 'none', tags: [], subtasks: [], created: 1, updated: 1 }],
  meetings: [{ id: 'm1', title: 'Seminar', date: today, time: '14:30', duration: 60, attendees: '', recurrence: 'none', updated: 1 }], ui: { view: 'today' } };
const b = await chromium.launch();
const open = async (opts = {}, studyCafe) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block', reducedMotion: 'no-preference', ...opts });
  const page = await ctx.newPage();
  page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
  await page.clock.install({ time: new Date(d0.toDateString() + ' 12:00:00') });
  await ctx.addInitScript(s => {
    if (sessionStorage.s) return; sessionStorage.s = '1';
    localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1');
  }, { ...seed, ...(studyCafe ? { studyCafe } : {}) });
  await page.goto(BASE); await page.waitForSelector('.scene-room[data-ready]');
  await page.evaluate(() => { const raf = window.requestAnimationFrame; window.frames_ = 0; window.requestAnimationFrame = f => { window.frames_++; return raf.call(window, f); }; });
  return page;
};
const frames = async (page, ms) => { await page.evaluate(() => { window.frames_ = 0; }); await page.clock.runFor(ms); return page.evaluate(() => window.frames_); };
const picture = page => page.$eval('.scene-room canvas:last-child', c => c.toDataURL().length + c.toDataURL().slice(-400));
const stir = async page => { await page.mouse.move(600, 700); await page.mouse.move(640, 720); };

console.log('--- moves, then rests');
let page = await open();
check('the room is painted', await page.$eval('.scene-room canvas', c => { const d = c.getContext('2d').getImageData(c.width / 2, c.height - 20, 1, 1).data; return d[3] === 255; }));
await stir(page);
const before = await picture(page);
check('it moves while you are active', (await frames(page, 2000)) > 10 && (await picture(page)) !== before);
await page.clock.runFor(16000);
check('and stops completely when left alone', (await frames(page, 5000)) === 0);
check('even as the sky outside moves on', (await frames(page, 25 * 60000)) === 0);
await stir(page);
check('it wakes again', (await frames(page, 1000)) > 5);

console.log('--- pages that cover the scene');
await go(page, 'Notes'); await page.clock.runFor(500); await stir(page);
check('nothing moves behind Notes', (await frames(page, 1500)) === 0);
await go(page, 'Today'); await page.clock.runFor(500);

console.log('--- Living scene switch');
await page.click('button:has-text("Ambience")');
await page.click('label:has-text("Living scene")');
await page.click('.modal button:has-text("Done")');
await stir(page); await page.clock.runFor(500);
check('switched off, it stays still', (await frames(page, 1500)) === 0);
check('the choice is saved', await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyCafe?.motion) === false);

console.log('--- day arc');
check('says what is next and when', /Seminar in (2h \d+m|2h|1h \d+m)/.test(await page.textContent('.day-arc .arc-label')), await page.textContent('.day-arc .arc-label'));
check('the sun is up at midday', !(await page.$('.arc-sun.moon')) && !!(await page.$('.arc-meet')));

console.log('--- finishing a task on the board');
await page.click('button[aria-label=\'Mark "First" done\']');
check('its line is struck through where it was', /First/.test(await page.textContent('.cafe-board-row.struck')) && /Second/.test(await page.textContent('.cafe-board-row.struck + .cafe-board-row')));
await page.clock.runFor(1200);
check('then leaves the board', !(await page.$('.cafe-board-row.struck')) && !(await page.$('.cafe-board >> text=First')) && !!(await page.$('.cafe-board >> text=Second')));
check('and is saved as done', await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).tasks.find(t => t.id === 't1').done) === true);

console.log('--- lights');
await page.click('.cafe-top button:has-text("Start 25m focus")');
check('go down while focusing', !!(await page.waitForSelector('.cafe-lights.low', { state: 'attached', timeout: 1500 }).catch(() => null)));
await page.click('[data-timer-card] button:has-text("Pause")');
check('come up when paused', !!(await page.waitForSelector('.cafe-lights:not(.low)', { state: 'attached', timeout: 1500 }).catch(() => null)));
check('no errors', !page.errors.length, page.errors.join(' | '));
await page.context().close();

console.log('--- Reduce Motion, and every room');
page = await open({ reducedMotion: 'reduce' });
await stir(page);
check('Reduce Motion: painted, never moving', (await frames(page, 1500)) === 0);
await page.context().close();
const rooms = await Promise.all(['library', 'latte', 'rain', 'matcha', 'night'].map(async id => {
  const p = await open({ viewport: { width: 390, height: 844 } }, { scene: { type: 'preset', id } });
  await stir(p); const n = await frames(p, 600);
  const r = { id, ok: n > 3 && !p.errors.length && await p.getAttribute('.scene-room', 'data-ready') === id && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n, e: p.errors };
  await p.context().close(); return r;
}));
for (const r of rooms) check(`${r.id} paints and moves on a phone`, r.ok, `${r.n} frames ${r.e.join()}`);
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
