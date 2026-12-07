import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
const OUT = OUTDIR;
let fails = 0;
const check = (label, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (!ok && d ? '  (' + d + ')' : '')); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: 'block', timezoneId: 'Europe/London' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.clock.install({ time: new Date(new Date().toDateString() + ' 09:00:00') });
await ctx.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  localStorage.setItem('folio_v1', JSON.stringify({ courses: [], coursesDeleted: [], tasks: [], ui: { view: 'student' } }));
  sessionStorage.setItem('seeded', '1');
});
await page.goto(BASE + '?view=student');
await page.waitForSelector('text=Student Hub', { timeout: 30000 });
const Z = '.cafe-top';
const MIN = 60 * 1000;
const ring = () => page.getAttribute(`${Z} svg[role="img"]`, 'aria-label');
const has = t => page.$(`${Z} >> text=${t}`).then(Boolean);

// idle card explains the long break
check('idle card states the long break (Classic 15m after every 4)', await has('Long break (15m) after every 4 sessions'));
await page.click('button.cafe-chip:has-text("Quick")');
check('idle card follows the preset (Quick 10m)', await has('Long break (10m) after every 4 sessions'));
check('preset chip tooltip mentions the long break', (await page.getAttribute('button.cafe-chip:has-text("Quick")', 'title')).includes('10 min long break after every 4 sessions'));
await page.click('button:has-text("Start 15m focus")');
check('Skip before focus 1 says "Skip to break"', (await page.getAttribute(`${Z} button:has-text("Skip")`, 'title')) === 'Skip to break');

for (let i = 1; i <= 4; i++) {
  check(`focus ${i}: shows "Session ${i} of 4"`, await has(`Session ${i} of 4`));
  if (i === 4) check('Skip before focus 4 says "Skip to long break"', (await page.getAttribute(`${Z} button:has-text("Skip")`, 'title')) === 'Skip to long break');
  await page.clock.runFor(15 * MIN + 1500);
  await page.waitForSelector(`${Z} >> text=Focus done`);
  if (i < 4) {
    check(`after focus ${i}: short break offered (3:00)`, await has('Focus done — take a break') && await has('Start break') && (await ring()) === '3:00 remaining');
    await page.click(`${Z} button:has-text("Start break")`);
    check(`short break ${i}: running, "Session ${i} of 4 done"`, await has('On a break') && await has(`Session ${i} of 4 done`));
    await page.clock.runFor(3 * MIN + 1500);
    await page.waitForSelector(`${Z} >> text=Break over`);
    check(`after break ${i}: next is "Session ${i + 1} of 4"`, await has(`Session ${i + 1} of 4`));
    await page.click(`${Z} button:has-text("Start focus")`);
  } else {
    check('after focus 4: LONG break offered (10:00)', await has('Focus done — time for a long break') && await has('Start long break') && (await ring()) === '10:00 remaining');
    await page.screenshot({ path: `${OUT}/l1-long-ready.png`, clip: { x: 1020, y: 130, width: 340, height: 400 } });
    // floating widget shows it too (on a page without its own timer card)
    await page.click('.nav-item:has-text("Tasks")');
    const w = 'div[style*="z-index: 9000"]';
    await page.waitForSelector(w);
    check('widget badge says "Long break ready", button "Start long break"', await page.$eval(w, el => /Long break ready/i.test(el.innerText) && /Start long break/.test(el.innerText)));
    await page.screenshot({ path: `${OUT}/l2-widget-long.png`, clip: { x: 1090, y: 540, width: 270, height: 330 } });
    await page.click('.nav-item:has-text("Student")');
    await page.waitForSelector(`${Z} button:has-text("Start long break")`);
    await page.click(`${Z} button:has-text("Start long break")`);
    check('long break running: status, cycle line, 10:00 ring', await has('On a long break') && await has('Cycle complete — rest up') && (await ring()) === '10:00 remaining');
    await page.screenshot({ path: `${OUT}/l3-long-running.png`, clip: { x: 1020, y: 130, width: 340, height: 400 } });
    await page.clock.runFor(4 * MIN);
    check('mid long break: ring keeps counting down (6:00)', (await ring()) === '6:00 remaining');
    await page.clock.runFor(6 * MIN + 1500);
    await page.waitForSelector(`${Z} >> text=Break over`);
    check('after long break: cycle restarts at "Session 1 of 4"', await has('Session 1 of 4') && (await ring()) === '15:00 remaining');
    await page.click(`${Z} button:has-text("Start focus")`);
    check('new cycle focus running', await has('Focusing') && await has('Session 1 of 4'));
  }
}
await page.click(`${Z} button:has-text("End")`);
await page.waitForTimeout(200);
check('4 full focus sessions logged today (1h, 4 sessions)', await has('Focused today · 1h · 4 sessions'), JSON.stringify(await page.evaluate(() => ({ t: [...document.querySelectorAll('*')].map(e => e.childNodes).flatMap(n => [...n]).filter(n => n.nodeType === 3 && /Focused today|focus time yet/.test(n.textContent)).map(n => n.parentElement.textContent).slice(0, 3), log: JSON.parse(localStorage.getItem('folio_v1')).studyLog, now: new Date().toString() }))));

// skip path: skipping the 4th focus lands on the long break
await page.click('button:has-text("Start 15m focus")');
for (let n = 0; n < 6; n++) { await page.click(`${Z} button:has-text("Skip")`); await page.waitForTimeout(80); }
check('after 6 skips (3 focus + 3 break) we are on focus 4', await has('Session 4 of 4') && await has('Focusing'));
await page.click(`${Z} button:has-text("Skip")`);
check('skipping focus 4 goes to the LONG break (10:00)', await has('On a long break') && (await ring()) === '10:00 remaining');
await page.click(`${Z} button:has-text("Skip")`);
check('skipping the long break returns to focus, cycle reset', await has('Focusing') && await has('Session 1 of 4'));
await page.click(`${Z} button:has-text("End")`);

// notification text
const notifs = await page.evaluate(() => {
  const study = { study: true, label: 'Alpha', mode: 'pomodoro', phase: 'work', workSecs: 900, breakSecs: 180, longBreakSecs: 600, longEvery: 4, long: false, endsAt: 1 };
  const task = { taskId: 't', mode: 'pomodoro', phase: 'work', workSecs: 1500, breakSecs: 300, endsAt: 1 };
  return {
    mid:      buildPomNotif({ ...study, sessionsDone: 0 }, null),
    fourth:   buildPomNotif({ ...study, sessionsDone: 3 }, null),
    eighth:   buildPomNotif({ ...study, sessionsDone: 7 }, null),
    afterLong: buildPomNotif({ ...study, phase: 'break', long: true, sessionsDone: 4 }, null),
    afterShort: buildPomNotif({ ...study, phase: 'break', long: false, sessionsDone: 1 }, null),
    taskFourth: buildPomNotif({ ...task, sessionsDone: 3 }, { title: 'My task' }),
  };
});
check('notification: normal session end → "3m break"', /3m break/.test(notifs.mid.body) && !/long/.test(notifs.mid.body));
check('notification: 4th session end → "10m long break"', /10m long break/.test(notifs.fourth.body));
check('notification: 8th session end → long break again', /10m long break/.test(notifs.eighth.body));
check('notification: long break over → "Long break\'s over"', notifs.afterLong.title === "Long break's over" && /Back to focus/.test(notifs.afterLong.body));
check('notification: short break over unchanged', notifs.afterShort.title === "Break's over");
check('task timer notification unchanged (5m break, no long break)', /5m break/.test(notifs.taskFourth.body) && !/long/.test(notifs.taskFourth.body));

// task timers (no longBreakSecs) never get a long break
const taskSkip = await page.evaluate(() => {
  const seen = [];
  let p = { taskId: 't', mode: 'pomodoro', phase: 'work', workSecs: 1500, breakSecs: 300, sessionsDone: 0, remaining: 1500, endsAt: Date.now() + 1500000, paused: false, awaitingStart: false };
  for (let i = 0; i < 9; i++) { pomSkip(p, n => { p = n; }, [], () => {}, null); seen.push(`${p.phase}:${p.remaining}:${p.long}`); }
  return seen;
});
check('task timer: 4 focus skips never produce a long break', taskSkip.filter((_, i) => i % 2 === 0).every(s => s === 'break:300:false'));
check('no page errors', errors.length === 0 || (console.log(errors), false));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
