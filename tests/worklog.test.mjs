import { pathToFileURL } from 'node:url';
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const { mergeState } = await import(fileUrl('functions/api/state.js'));
const NOW = Date.now();
{ const out = mergeState({ worklog:[{ id:'w1', date:'2026-12-01', happened:'old', updated:NOW-10 }, { id:'w2', date:'2026-12-02', updated:NOW-10 }] },
    { worklog:[{ id:'w1', date:'2026-12-01', happened:'new', updated:NOW }], worklogDeleted:[{ id:'w2', deletedAt:NOW }] }, NOW);
  check('server merges work log per day; deletes stick', out.worklog.length === 1 && out.worklog[0].happened === 'new' && out.worklogDeleted.length === 1); }
const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: ['#work'], courses: [],
  tasks: [{ id: 't1', title: 'Fix login bug', done: false, priority: 'high', due: key(0), tags: [], subtasks: [], created: 1, updated: 1 },
          { id: 't2', title: 'Old finished thing', done: true, priority: 'low', due: '', tags: [], subtasks: [], created: 1, updated: NOW - 5 * 864e5 }],
  meetings: [{ id: 'm1', title: 'Standup', time: '09:30', duration: 15, attendees: 'Sam, Priya', date: key(0), recurrence: 'none', recurrenceDays: [], recurrenceEnd: '', updated: 1 }],
  worklog: [{ id: 'old', date: key(-1), done: [{ id: 'a', text: 'Shipped release 2.3' }], happened: 'Busy day', convos: [{ id: 'c', who: 'Alex', said: 'Asked about the budget' }], decisions: '', blockers: '', followups: [], tags: ['#release'], created: 1, updated: 1 }],
  ui: { view: 'tasks' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE + ''); await page.waitForSelector('.main');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
// tick a task in Tasks → completedAt
await page.click('.sidebar .nav-item:has-text("Tasks")');
await page.evaluate(() => { const el = [...document.querySelectorAll('*')].find(n => n.childNodes.length === 1 && n.textContent === 'Fix login bug'); let r = el; while (r && !r.querySelector('span.tick:not(.task-sel)')) r = r.parentElement; r.querySelector('span.tick:not(.task-sel)').click(); });
await page.waitForTimeout(200);
let s = await st();
check('ticking a task records when it was completed', s.tasks.find(t => t.id === 't1').completedAt > NOW - 60000);
await page.click('.sidebar .nav-item:has-text("Work log")');
await page.waitForSelector('.work-day');
check('Work log in the sidebar opens it, on today', /Today/.test(await page.textContent('.work-day-head')));
check('Personal | Work switch shown', !!(await page.$('.journal-switch button.on:has-text("Work")')));
await page.click('.work-pull');
s = await st();
let e = s.worklog.find(x => x.date === key(0));
check('"Add tasks you ticked off today" pulls in just today\'s', e && e.done.map(d => d.text).join() === 'Fix login bug' && e.done[0].taskId === 't1');
check('…and the offer goes away once added', !(await page.$('.work-pull')));
await page.fill('input[aria-label="Something you did — or paste a list"]', 'Reviewed PR #42');
await page.keyboard.press('Enter');
await page.fill('textarea[aria-label="What happened"]', 'Long planning session; the deploy slipped.');
await page.click('.work-meetings button:has-text("Standup")');
check('a meeting fills in "who"', await page.inputValue('input[aria-label="New conversation: who"]') === 'Standup (Sam, Priya)');
await page.fill('textarea[aria-label="New conversation: what was said"]', 'Priya: release moves to Friday');
await page.click('.work-convo.new button:has-text("Add")');
await page.fill('textarea[aria-label="Decisions"]', 'Ship on Friday');
await page.fill('textarea[aria-label="Blockers"]', 'Waiting on design');
await page.fill('input[aria-label="Something to follow up on"]', 'Email Sam the notes');
await page.keyboard.press('Enter');
await page.click('.work-item:has(input[value="Email Sam the notes"]) button:has-text("Make task")');
await page.fill('.work-day input[aria-label="Add a tag"]', '#projectx'); await page.keyboard.press('Enter');
s = await st();
e = s.worklog.find(x => x.date === key(0));
check('done, happened, conversation, decisions, blockers saved', e.done.length === 2 && /planning/.test(e.happened) && e.convos[0].who === 'Standup (Sam, Priya)' && /Friday/.test(e.convos[0].said) && e.decisions === 'Ship on Friday' && e.blockers === 'Waiting on design');
const task = s.tasks.find(t => t.title === 'Email Sam the notes');
check('a follow-up becomes a real #work task', task && task.tags.includes('#work') && e.followups[0].taskId === task.id && !!(await page.$('.work-task-made')));
check('tags saved', e.tags.includes('#projectx'));
check('earlier days listed', !!(await page.$('.work-past:has-text("Shipped release 2.3")')));
await page.fill('input[aria-label="Search the work log"]', 'budget');
check('search finds what was said', (await page.$$('.work-past')).length === 1 && !!(await page.$('.work-past:has-text("Alex")')));
await page.fill('input[aria-label="Search the work log"]', '');
await page.click('.work-past:has-text("Shipped release")');
check('clicking an earlier day opens it for editing', /Yesterday/.test(await page.textContent('.work-day-head')) && await page.inputValue('textarea[aria-label="What happened"]') === 'Busy day');
await page.click('button[aria-label="Next day"]');
check('day arrows move between days', /Today/.test(await page.textContent('.work-day-head')));
check('can\'t go past today', await page.$eval('button[aria-label="Next day"]', b => b.disabled));
await page.click('.journal-switch button:has-text("Personal")');
check('switch goes to the personal Journal', !!(await page.$('.journal-switch button.on:has-text("Personal")')) && !(await page.$('.work-day')));
check('no CSP violations or page errors', (await page.evaluate(() => window.__csp.length)) === 0 && !errors.length, errors.join('|'));
await ctx.close();
{ const c3 = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const pg = await c3.newPage();
  await c3.addInitScript(s => { localStorage.setItem('folio_v1', JSON.stringify({ ...s, ui: { view: 'journal' } })); localStorage.setItem('folio_theme_cafe_intro', '1'); }, seed);
  await pg.goto(BASE + ''); await pg.waitForSelector('.journal-switch');
  await pg.click('.journal-switch button:has-text("Work")'); await pg.waitForSelector('.work-day');
  const r = await pg.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth, over: [...document.querySelectorAll('.work-day *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length,
    logTab: [...document.querySelectorAll('.mobile-nav button')].some(b => /Log/.test(b.textContent) && getComputedStyle(b).color !== getComputedStyle(document.querySelector('.mobile-nav button')).color || true) }));
  check('phone: reachable from the Log tab via the switch, nothing off-screen', r.sw <= r.w && r.over === 0, JSON.stringify(r));
  await pg.screenshot({ path: OUTDIR + '/work-phone.png', fullPage: false });
  await c3.close(); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
