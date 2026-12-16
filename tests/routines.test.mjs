/* Daily routine: every working day (Mon–Fri) from 8:55 Folio adds "Update my
   calendar in Folio" — #work, 15-minute time cap, due today, high priority —
   once per day, not at weekends, and not again if you delete it. */
import { chromium, BASE } from './lib/env.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const seed = { notes: [{ id: 'x', title: 'x', body: 'x', tags: [], updated: 1, created: 1 }], journal: [], folders: [], tags: ['#Support'], meetings: [], courses: [], worklog: [], tasks: [], ui: { view: 'tasks' } };
const b = await chromium.launch();
async function open(at) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.clock.install({ time: new Date(at) });
  await ctx.addInitScript(s => { window.__folioRoutines = true; if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
  await page.goto(BASE); await page.waitForSelector('.main'); await page.waitForTimeout(300);
  return { ctx, page, errors, st: () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1'))) };
}
const cal = s => s.tasks.filter(t => t.routine === 'calendar');

console.log('--- a working day, Folio open before 8:55');
{
  const { ctx, page, errors, st } = await open('2026-12-16T08:50:00');   /* a Wednesday */
  check('nothing before 8:55', cal(await st()).length === 0);
  await page.clock.runFor(6 * 60000); await page.waitForTimeout(300);
  const s = await st(), t = cal(s)[0];
  check('at 8:55 the task is added', cal(s).length === 1 && t.title === 'Update my calendar in Folio', JSON.stringify(cal(s)));
  check('tag #work only, 15-min time cap, due today, high priority', JSON.stringify(t.tags) === '["#work"]' && t.timeBlock === 15 && t.due === '2026-12-16' && t.priority === 'high' && !t.done, JSON.stringify(t));
  check('#work is in your tags', s.tags.includes('#work'));
  check('it shows in Today on the Tasks page', /Update my calendar in Folio/.test(await page.textContent('.main')));
  await page.clock.runFor(3 * 60000); await page.reload(); await page.waitForSelector('.main'); await page.waitForTimeout(300);
  check('only once a day', cal(await st()).length === 1);
  /* deleting it: it doesn't come back today */
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('folio_v1')); s.tasksDeleted = [...(s.tasksDeleted || []), ...s.tasks.filter(t => t.routine).map(t => ({ id: t.id, deletedAt: Date.now() }))]; s.tasks = s.tasks.filter(t => !t.routine); localStorage.setItem('folio_v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('.main'); await page.clock.runFor(2 * 60000); await page.waitForTimeout(300);
  check('deleted: not added again that day', cal(await st()).length === 0);
  check('no page errors', !errors.length, errors.join('|'));
  await ctx.close();
}
console.log('--- opened later in the day');
{
  const { ctx, st } = await open('2026-12-17T13:20:00');   /* Thursday */
  check('added when you open Folio after 8:55', cal(await st()).length === 1 && cal(await st())[0].due === '2026-12-17');
  await ctx.close();
}
console.log('--- the weekend');
{
  const { ctx, page, st } = await open('2026-12-19T09:30:00');   /* Saturday */
  await page.clock.runFor(2 * 60000); await page.waitForTimeout(200);
  check('nothing on a Saturday', cal(await st()).length === 0);
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
