/* Work log → notes: make a note (or knowledge-base entry) from a logged day,
   choosing what goes in and where it lands; add to an existing note; a whole
   week at once; the day links back to the notes made from it. */
import { chromium, BASE, OUTDIR } from './lib/env.mjs';
import { go } from './lib/nav.mjs';
let fails = 0;
const check = (l, ok, d) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? `  (${d})` : '')); };
const p2 = n => String(n).padStart(2, '0');
const fk = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const today = fk(new Date());
/* another day in the same Mon–Sun week (Monday if today isn't, else Tuesday… no: else nothing earlier — use Sunday-safe pick) */
const monday = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; })();
const other = fk(monday) !== today ? fk(monday) : (() => { const d = new Date(monday); d.setDate(d.getDate() + 1); return fk(d); })();
const E = (date, extra) => ({ id: 'w-' + date, date, done: [], happened: '', convos: [], decisions: '', blockers: '', followups: [], tags: [], created: 1, updated: 1, ...extra });
const seed = { notes: [{ id: 'kb', emoji: '📘', title: 'Payments KB', body: 'Existing knowledge.', tags: ['#payments'], links: [], images: [], files: [], folderId: null, created: 1, updated: 5 }],
  journal: [], folders: [{ id: 'f1', name: 'Work', parentId: null }], tags: ['#work'], meetings: [], courses: [],
  tasks: [{ id: 't1', title: 'Chase Sharma', done: true, tags: [], subtasks: [], created: 1, updated: 1 },
    { id: 't2', title: 'RS-182 Sort out payments', done: true, completedAt: Date.now(), tags: [], subtasks: [], created: 1, updated: Date.now() }],
  worklog: [
    E(today, { done: [{ id: 'd1', text: 'RS-182 Sort out payments', taskId: 't2' }], happened: 'Busy day on payments.\nRelease went out.',
      convos: [{ id: 'c1', who: 'StandUp', said: 'Payments retry is flaky\nDave will look' }, { id: 'c2', who: 'Sharma', said: 'Wants the ticket closed' }],
      decisions: 'Retry 3 times\n- Alert after 5 min', blockers: 'Waiting on infra access',
      followups: [{ id: 'f1', text: 'Chase Sharma', taskId: 't1' }, { id: 'f2', text: 'Write runbook' }], tags: ['#payments'] }),
    E(other, { done: [{ id: 'd2', text: 'AWS DB patch' }], happened: 'Patched the DB.' }),
  ],
  ui: { view: 'work' } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await ctx.addInitScript(s => { if (sessionStorage.getItem('s')) return; localStorage.setItem('folio_v1', JSON.stringify(s)); localStorage.setItem('folio_theme_cafe_intro', '1'); sessionStorage.setItem('s', '1'); }, seed);
await page.goto(BASE); await page.waitForSelector('.work-day');
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const modal = '[role="dialog"][aria-label="Make a note from the work log"]';
const openModal = async () => { await page.click('.work-day button:has-text("Make a note")'); await page.waitForSelector(modal); };

console.log('--- make a new note in a new folder');
await openModal();
let prev = await page.textContent(`${modal} .wn-preview`);
check('preview shows what happened, conversations and decisions', /Busy day on payments/.test(prev) && /StandUp/.test(prev) && /Retry 3 times/.test(prev), prev.slice(0, 200));
await page.screenshot({ path: `${OUTDIR}/worklog-note-modal.png` });
await page.click(`${modal} label:has-text("Blockers") input`);
await page.click(`${modal} .wn-convos label:has-text("Sharma") input`);
prev = await page.textContent(`${modal} .wn-preview`);
check('unticking leaves things out of the preview', !/infra access/.test(prev) && !/Wants the ticket/.test(prev) && /Dave will look/.test(prev));
await page.selectOption(`${modal} select[aria-label="Folder"]`, '__new');
await page.fill(`${modal} input[aria-label="New folder name"]`, 'Knowledge base');
await page.fill(`${modal} input[aria-label="Note title"]`, 'Payments standup');
await page.click(`${modal} button:has-text("Make & open")`);
await page.waitForTimeout(300);
let s = await st();
const n = s.notes.find(x => x.title === 'Payments standup');
const kbFolder = s.folders.find(f => f.name === 'Knowledge base');
check('note made in the new folder', !!n && !!kbFolder && n.folderId === kbFolder.id, JSON.stringify(n && n.folderId));
check('body has the picked parts as markdown', n && /## What happened\n\nBusy day/.test(n.body) && /- RS-182/.test(n.body) && /\*\*StandUp\*\*\n> Payments retry is flaky\n> Dave will look/.test(n.body)
  && /## Decisions\n\n- Retry 3 times\n- Alert after 5 min/.test(n.body), n && n.body);
check('left-out parts are not in it', n && !/Blockers|infra access|Sharma\*\*/.test(n.body));
check('follow-ups become checkboxes (a done task ticked)', n && /- \[x\] Chase Sharma _\(in Tasks\)_/.test(n.body) && /- \[ \] Write runbook/.test(n.body), n && n.body);
check('the day\'s tags come along', n && n.tags.includes('#payments'));
check('it opens the note', s.ui.view === 'notes' && s.ui.noteId === n.id);
let day = s.worklog.find(e => e.date === today);
check('the day remembers the note', day.noteIds?.includes(n.id));
check('what went in is cleared from the day', day.happened === '' && day.decisions === '' && day.done.length === 0 && day.followups.length === 0, JSON.stringify(day));
check('what was left out stays (blockers, the unticked conversation)', day.blockers === 'Waiting on infra access' && day.convos.length === 1 && day.convos[0].who === 'Sharma', JSON.stringify(day.convos));
check('tags stay on the day', day.tags.includes('#payments'));

console.log('--- link back, and add to an existing note');
await go(page, 'Journal'); await page.waitForTimeout(200);
if (!(await page.$('.work-day'))) { await page.click('.journal-switch button:has-text("Work")'); await page.waitForSelector('.work-day'); }
check('the day links to the note', /Notes from this day[\s\S]*Payments standup/.test(await page.textContent('.wn-made')));
check('the cleared fields are empty, ready for new items', (await page.inputValue('textarea[aria-label="What happened"]')) === '' && (await page.inputValue('textarea[aria-label="Decisions"]')) === '');
check('a task moved into the note isn\'t offered to add again', !(await page.$('.work-pull')));
check('the earlier-days card shows the note', /Payments standup/.test(await page.textContent('.work-history')));
await openModal();
await page.click(`${modal} button:has-text("Add to an existing note")`);
await page.fill(`${modal} input[aria-label="Find a note"]`, 'KB');
await page.click(`${modal} .wn-note:has-text("Payments KB")`);
await page.click(`${modal} label:has-text("Clear the day afterwards") input`);
await page.click(`${modal} button:text-is("Add")`);
await page.waitForTimeout(300);
s = await st();
const kb = s.notes.find(x => x.id === 'kb');
check('added to the end of the existing note under the date', /^Existing knowledge\.\n\n---\n\n## /.test(kb.body) && /infra access/.test(kb.body) && /Wants the ticket closed/.test(kb.body), kb.body.slice(0, 160));
day = s.worklog.find(e => e.date === today);
check('with "clear" unticked the day keeps its items', day.blockers === 'Waiting on infra access' && day.convos.length === 1);
check('the day links to both notes', day.noteIds.length === 2 && day.noteIds.includes('kb'));
check('stays on the work log', s.ui.view === 'work' || !!(await page.$('.work-day')));

console.log('--- the whole week');
await openModal();
await page.click(`${modal} button:has-text("That week")`);
await page.click(`${modal} button:has-text("Make note")`);
await page.waitForTimeout(300);
s = await st();
const wk = s.notes.find(x => /^Work week/.test(x.title));
check('a week note has a section per logged day, oldest first', !!wk && (wk.body.match(/^## /gm) || []).length === 2 && (other < today ? wk.body.indexOf('AWS DB patch') < wk.body.indexOf('infra access') : wk.body.indexOf('infra access') < wk.body.indexOf('AWS DB patch'))   /* on a Monday the other day is later in the week */, wk && wk.body.slice(0, 300));
check('both days link to it', s.worklog.filter(e => (e.noteIds || []).includes(wk?.id)).length === 2);
const od = s.worklog.find(e => e.date === other);
check('both days are cleared', od.done.length === 0 && od.happened === '' && s.worklog.find(e => e.date === today).blockers === '');
check('a cleared day still shows under earlier days, with its note', (await page.$$('.work-past')).length === 2 && /Work week/.test(await page.textContent('.work-history')));

console.log('--- an empty day');
const prevBtn = page.locator('.work-day button[aria-label="Previous day"]');
/* find a day with nothing logged: go back until one is empty */
for (let i = 0; i < 10; i++) { if (await page.locator('.work-day button:has-text("Make a note")').isDisabled()) break; await prevBtn.click(); await page.waitForTimeout(80); }
check('nothing logged → Make a note is disabled', await page.locator('.work-day button:has-text("Make a note")').isDisabled());
check('no page errors', !errors.length, errors.join('|'));
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
