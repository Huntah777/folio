/* The timer's sound: booked ahead on the audio clock when a phase starts (so a
   throttled background tab still rings on time), cancelled on pause, rebooked
   on resume, rung exactly once — and rung at the end anyway if audio couldn't
   be booked. When Folio isn't the focused window the page also shows the
   "time's up" notification itself. A recording fake stands in for Web Audio. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const MIN = 60000;
const seed = { notes: [], journal: [], folders: [], tags: [], meetings: [], tasks: [], courses: [], ui: { view: 'today' } };

async function run(startState) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
  await ctx.addInitScript(([s, startState]) => {
    if (!sessionStorage.getItem('s')) { localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }
    const A = window.__audio = { starts: [], stops: 0, ctxs: 0, notifs: [], focus: true };
    class Ctx {
      constructor() { A.ctxs++; this.state = startState; this.currentTime = 100; this.destination = {}; A.ctx = this; }
      resume() { if (startState === 'running') { this.state = 'running'; this.onstatechange?.(); } return Promise.resolve(); }
      createOscillator() { return { type: '', frequency: { value: 0 }, connect() {}, start(t) { A.starts.push(t); }, stop(t) { if (t === undefined) A.stops++; } }; }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
      createBufferSource() { return { connect() {}, start() {} }; }
      createBuffer() { return {}; }
    }
    window.AudioContext = Ctx; window.webkitAudioContext = Ctx;
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
    const reg = { showNotification: async (t, o) => { A.notifs.push([t, o.tag]); }, pushManager: { getSubscription: async () => null } };
    Object.defineProperty(navigator.serviceWorker, 'ready', { get: () => Promise.resolve(reg) });
    document.hasFocus = () => A.focus;
  }, [seed, startState]);
  await page.goto(BASE); await page.waitForSelector('.cafe-board');
  return { b, page, errors, A: () => page.evaluate(() => { const a = window.__audio; return { starts: a.starts, stops: a.stops, ctxs: a.ctxs, notifs: a.notifs }; }) };
}

console.log('--- audio running: booked ahead');
{
  const { b, page, errors, A } = await run('running');
  await page.click('.cafe-top button:has-text("Start 25m focus")');
  await page.waitForTimeout(200);
  let a = await A();
  check('one shared audio context', a.ctxs === 1, a.ctxs);
  check('the focus-done chime is booked 25 minutes ahead on the audio clock', a.starts.length > 0 && Math.abs(Math.min(...a.starts) - (100 + 25 * 60)) < 1, a.starts.slice(0, 3).join());
  const booked = a.starts.length;
  await page.click('[data-timer-card] button:has-text("Pause")'); await page.waitForTimeout(150);
  a = await A();
  check('pausing cancels it', a.stops >= booked, `${a.stops}/${booked}`);
  await page.click('[data-timer-card] button:has-text("Resume")'); await page.waitForTimeout(150);
  a = await A();
  check('resuming books it again', a.starts.length === booked * 2, a.starts.length);
  /* in another window when it ends */
  await page.evaluate(() => { window.__audio.focus = false; });
  await page.clock.runFor(25 * MIN + 2000); await page.waitForTimeout(300);
  a = await A();
  check('the booked chime is not rung a second time at the end', a.starts.length === booked * 2, a.starts.length);
  check('the page shows the notification when Folio is not focused', a.notifs.length === 1 && a.notifs[0][1] === 'pomodoro' && /Focus session complete/.test(a.notifs[0][0]), JSON.stringify(a.notifs));
  /* start the break while looking at Folio: no notification at its end, chime booked for the break */
  await page.evaluate(() => { window.__audio.focus = true; });
  await page.click('[data-timer-card] button:has-text("Start break")'); await page.waitForTimeout(150);
  const before = (await A()).starts.length;
  check('the break-over chime is booked when the break starts', before > booked * 2, before);
  await page.clock.runFor(5 * MIN + 2000); await page.waitForTimeout(300);
  a = await A();
  check('no notification while you are looking at Folio', a.notifs.length === 1, JSON.stringify(a.notifs));
  check('Test chime plays now', await (async () => { const n = (await A()).starts.length; await page.click('[data-timer-card] button:has-text("End")'); await page.waitForTimeout(150); await page.click('.cafe-top button:has-text("Test chime")'); await page.waitForTimeout(100); return (await A()).starts.length > n; })());
  check('no page errors', !errors.length, errors.join('|'));
  await b.close();
}

console.log('--- audio blocked when the session starts: rings at the end instead');
{
  const { b, page, errors, A } = await run('suspended');
  await page.click('.cafe-top button:has-text("Start 25m focus")'); await page.waitForTimeout(200);
  check('nothing could be booked', (await A()).starts.length === 0);
  await page.clock.runFor(25 * MIN + 2000); await page.waitForTimeout(300);
  const a = await A();
  check('the chime rings when the session ends', a.starts.length > 0, a.starts.length);
  check('no page errors', !errors.length, errors.join('|'));
  await b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
