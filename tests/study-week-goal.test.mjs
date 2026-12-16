/* Weekly study goal: a range (default 9–20h) per Mon–Sun week. Every course's
   study time adds up (plus general study), shown against the range with a
   per-course breakdown. Alerts: reaching the minimum, going over the maximum,
   and from Friday being under half the minimum — each once a week. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const H = 3600, MIN = 60000;
/* Friday 18 Dec 2026, 10:00 — week of Mon 14 Dec */
const FRI = '2026-12-18T10:00:00';
const C = (id, title, color) => ({ id, emoji: '📚', title, startDate: '2026-12-01', endDate: '2027-02-01', status: 'active', color, modules: [], assignments: [], notes: '', created: 1, updated: 1 });
const base = log => ({ notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: [], meetings: [], tasks: [], worklog: [],
  courses: [C('aws', 'AWS course', 'orange'), C('ts', 'TypeScript', 'blue')], studyLog: log, ui: { view: 'student' } });
const b = await chromium.launch();
async function open(seed, at = FRI) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 950 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.clock.install({ time: new Date(at) });
  await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE); await page.waitForSelector('.wk-study');
  await page.waitForTimeout(300);
  return { ctx, page, errors, card: () => page.textContent('.wk-study'), toast: async () => (await page.$('.folio-toast')) ? page.textContent('.folio-toast') : '' };
}

console.log('--- Friday, well under the minimum');
{
  const { ctx, page, errors, card, toast } = await open(base({
    '2026-12-14': { secs: 2 * H, sessions: 4, byCourse: { aws: 1.5 * H, ts: 0.5 * H } },
    '2026-12-16': { secs: 1 * H, sessions: 2, byCourse: { _general: 0.5 * H } },   /* 30m general study; the other 30m was plain focus */
    '2026-12-11': { secs: 9 * H, sessions: 9, byCourse: { aws: 9 * H } },           /* last week — doesn't count */
  }));
  const c = await card();
  check('every course plus general study adds up (2h 30m), plain focus and last week don\'t', /2h 30m/.test(c), c.slice(0, 140));
  check('shows the range', /Goal 9–20h/.test(c));
  check('per-course breakdown', /AWS course\s*1h 30m/.test(c) && /TypeScript\s*30m/.test(c) && /General study\s*30m/.test(c), c);
  check('says it\'s well behind with the days left (Fri, Sat, Sun)', /Well behind — 6h 30m to reach 9h with 3 days left/.test(c), c);
  check('Friday alert', /Behind on study this week/.test(await toast()), await toast());
  check('status marked', (await page.getAttribute('.wk-study', 'data-status')) === 'behind');
  await page.screenshot({ path: `${OUTDIR}/study-week-goal.png` });
  /* reopening the same week doesn't nag again */
  await page.reload(); await page.waitForSelector('.wk-study'); await page.waitForTimeout(300);
  check('the Friday alert comes once a week', !/Behind on study/.test(await toast()));
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close();
}

console.log('--- Wednesday, a little under: not behind, just the pace');
{
  const { ctx, card, toast } = await open(base({ '2026-12-14': { secs: 2 * H, sessions: 4, byCourse: { aws: 2 * H } } }), '2026-12-16T10:00:00');
  const c = await card();
  check('mid-week: what\'s left and the daily pace', /7h to reach 9h · about 1h 24m a day over the 5 days left/.test(c), c);
  check('no alert mid-week', !(await toast()));
  await ctx.close();
}

console.log('--- reaching the minimum during a session, then going over');
{
  const { ctx, page, errors, card, toast } = await open(base({ '2026-12-14': { secs: 8.9 * H, sessions: 12, byCourse: { aws: 8.9 * H } } }));
  check('no alert yet at 8h 54m', !(await toast()));
  /* study TypeScript from the course timer */
  await page.selectOption('select[aria-label="What are you studying?"]', 'ts');
  await page.click('[data-timer-card] button:has-text("Start 25m focus"), .cafe-top button:has-text("Start 25m focus")');
  /* 8h54m + 6m = 9h: step through so the brief notice is caught as it appears */
  let seen = '';
  for (let i = 0; i < 28 && !/Weekly study goal reached/.test(seen); i++) { await page.clock.runFor(15000); await page.waitForTimeout(40); seen = await toast(); }
  const atMs = await page.evaluate(() => Date.now());
  check('alert the moment the running session reaches 9h', /Weekly study goal reached/.test(seen) && atMs >= new Date('2026-12-18T10:06:00').getTime() && atMs <= new Date('2026-12-18T10:06:30').getTime(), seen + ' @' + new Date(atMs).toTimeString());
  await page.clock.runFor(MIN);
  check('card shows in range', (await page.getAttribute('.wk-study', 'data-status')) === 'in' && /In your range/.test(await card()));
  await page.click('[data-timer-card] button:has-text("End")');
  /* lower the maximum so this week is over it */
  await page.click('.wk-study button:has-text("Goal")');
  await page.fill('input[aria-label="Maximum hours a week"]', '8');
  check('max under min can\'t be saved', await page.isDisabled('.wk-edit button[type="submit"]'));
  await page.fill('input[aria-label="Minimum hours a week"]', '6');
  await page.click('.wk-edit button[type="submit"]');
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyCafe);
  check('range saved (synced with study settings)', s.weekMin === 6 && s.weekMax === 8, JSON.stringify(s));
  check('over the maximum: alert to rest', /Over your weekly study limit/.test(await toast()), await toast());
  check('card says over', (await page.getAttribute('.wk-study', 'data-status')) === 'over' && /over your 8h limit — time to rest/.test(await card()), await card());
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyLog['2026-12-18']);
  check('the session was logged against the course', log?.byCourse?.ts >= 6 * 60, JSON.stringify(log));
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close();
}

console.log('--- general study counts; Today\'s plain focus doesn\'t');
{
  const { ctx, page } = await open(base({}), '2026-12-15T10:00:00');
  await page.click('[data-timer-card] button:has-text("Start 25m focus"), .cafe-top button:has-text("Start 25m focus")');
  await page.clock.runFor(26 * MIN); await page.waitForTimeout(300);
  let log = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyLog['2026-12-15']);
  check('general study from the Student Hub is logged as study', log?.byCourse?._general === 25 * 60, JSON.stringify(log));
  await page.click('[data-timer-card] button:has-text("End")');
  await go(page, 'Today'); await page.waitForTimeout(200);
  await page.click('.cafe-top button:has-text("Start 25m focus")');
  await page.clock.runFor(26 * MIN); await page.waitForTimeout(300);
  log = await page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')).studyLog['2026-12-15']);
  check('Today\'s "Just focus" adds to focus time but not to study', log.secs === 50 * 60 && log.byCourse._general === 25 * 60, JSON.stringify(log));
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
