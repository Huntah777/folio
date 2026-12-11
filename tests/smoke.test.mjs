// Functional smoke test across the redesigned app.
import { chromium, BASE, ROOT, OUTDIR, fileUrl } from './lib/env.mjs';
let fails = 0;
const check = (label, ok, detail) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (!ok && detail ? `  (${detail})` : '')); };
const step = async (label, fn) => { try { await fn(); } catch (e) { fails++; console.log(`FAIL ${label}  (threw: ${String(e.message).split('\n')[0]})`); } };

const p2 = n => String(n).padStart(2, '0');
const key = off => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const now = Date.now();
const seed = {
  notes: [{ id: 'n1', emoji: '📖', title: 'Lecture notes', body: 'Some body', tags: ['#ideas'], links: [], images: [], files: [], created: now, updated: now }],
  tasks: [
    { id: 't1', title: 'Due today task', done: false, priority: 'high', due: key(0), tags: ['#work'], subtasks: [], created: now, updated: now },
    { id: 't2', title: 'Overdue task', done: false, priority: 'medium', due: key(-2), tags: [], subtasks: [], created: now, updated: now },
  ],
  meetings: [{ id: 'm1', title: 'Seminar', date: key(0), time: '23:59', duration: 60, attendees: '', recurrence: 'none', updated: now }],
  journal: [], folders: [{ id: 'f1', name: 'University', parentId: null }], courses: [], tags: ['#work', '#ideas'],
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: 'block', timezoneId: 'Europe/London' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('dialog', d => d.accept());
// first visit only: an existing device that had chosen Dark, before the café intro
await ctx.addInitScript(s => {
  if (sessionStorage.getItem('seeded')) return;
  localStorage.setItem('folio_v1', JSON.stringify({ ...s, coursesDeleted: [], ui: { view: 'today' } }));
  localStorage.setItem('folio_theme', 'dark');
  sessionStorage.setItem('seeded', '1');
}, seed);
await page.goto(BASE + '');
await page.waitForSelector('.main', { timeout: 30000 });
await page.waitForTimeout(600);
const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('folio_v1')));
const nav = async label => { await page.click(`.sidebar .nav-item:has-text("${label}")`); await page.waitForTimeout(250); };

await step('theme migration', async () => {
  check('existing device on Dark is switched to Study Café once', await page.evaluate(() => document.documentElement.dataset.theme) === 'cafe' && await page.evaluate(() => localStorage.getItem('folio_theme_cafe_intro')) === '1');
  check('café frame wraps Today', !!(await page.$('.study-cafe')));
});

await step('Today', async () => {
  check('Today shows the café header and board', !!(await page.$('text=Today\'s menu')) && !!(await page.$('.cafe-board >> text=Seminar')));
  await page.click('.cafe-board button[aria-label^="Mark \\"Due today task\\""]');
  await page.waitForTimeout(150);
  check('ticking a task on the board marks it done', (await st()).tasks.find(t => t.id === 't1').done === true);
  await page.click('.cafe-libnote:has-text("Lecture notes")');
  await page.waitForTimeout(250);
  const s = await st();
  check('note card opens the note', s.ui.view === 'notes' && s.ui.noteId === 'n1');
});

await step('per-section Ambience', async () => {
  await nav('Tasks');
  await page.click('button:has-text("Ambience")');
  check('Ambience says Tasks follows the hub', !!(await page.$('text=Tasks follows the Student Hub')));
  await page.click('.cafe-tile:has-text("Old library")');
  await page.click('.modal button:has-text("Done")');
  let s = await st();
  check('Tasks got its own scene', s.studyCafe?.scenes?.tasks?.scene?.id === 'library');
  await nav('Today');
  s = await st();
  check('Today still follows the hub scene', !s.studyCafe?.scenes?.today);
  await nav('Tasks');
  await page.click('button:has-text("Ambience")');
  await page.click('button:has-text("Use this scene in every section")');
  await page.click('.modal button:has-text("Done")');
  s = await st();
  check('"every section" applies it to the hub base and clears overrides', s.studyCafe.scene?.id === 'library' && Object.keys(s.studyCafe.scenes || {}).length === 0);
});

await step('Tasks', async () => {
  await page.fill('input[placeholder="New task…"]', 'Smoke test task');
  await page.click('form.card button:has-text("Add")');
  await page.waitForTimeout(150);
  check('quick add creates a task', (await st()).tasks.some(t => t.title === 'Smoke test task'));
  const card = '.cafe-taskcard:has-text("Smoke test task")';
  check('new task renders as a library card', !!(await page.$(card)));
  await page.hover(card);
  await page.click(`${card} button[title="Add subtasks"]`);
  await page.fill(`${card} input[placeholder="Add subtask…"]`, 'Sub one');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('subtasks open inside the card and can be added', (await st()).tasks.find(t => t.title === 'Smoke test task').subtasks.length === 1 && !!(await page.$(`${card} >> text=Sub one`)));
  await page.click('button:has-text("Select all")');
  check('select all marks every visible card', (await page.$$('.cafe-taskcard.sel')).length >= 2);
  await page.click('button:has-text("Deselect all")');
  await page.click('.card .pill:has-text("#work")');
  check('tag filter narrows the list', (await page.$$('.cafe-taskcard:not([style*="opacity"])')).length >= 1 && !(await page.$('.cafe-taskcard:has-text("Smoke test task")')));
  await page.click('.card .pill:has-text("All")');
});

await step('Notes', async () => {
  await nav('Notes');
  await page.click('.cafe-panel button.btn-primary[title="New note"]');
  await page.waitForTimeout(300);
  const s = await st();
  check('new note is created and opened', s.notes.length === 2 && !!s.ui.noteId);
  check('editor sits on the café sheet', !!(await page.$('.cafe-editor-sheet')));
  await page.fill('textarea[placeholder="Untitled"], input[placeholder="Untitled"]', 'Café smoke note');
  await page.waitForTimeout(300);
  check('typing a title saves it', (await st()).notes.some(n => n.title === 'Café smoke note'));
});

await step('Journal', async () => {
  await nav('Journal');
  await page.fill('textarea[placeholder^="Write whatever"]', 'A quiet smoke-test entry');
  await page.click('button:has-text("Save entry")');
  await page.waitForTimeout(200);
  check('journal entry saves and shows', (await st()).journal.length === 1 && !!(await page.$('text=A quiet smoke-test entry')));
  await page.fill('input[placeholder="Search entries by text…"]', 'quiet');
  check('journal search still works', !!(await page.$('text=A quiet smoke-test entry')));
});

await step('Calendar', async () => {
  await nav('Calendar');
  check('month grid is on the café sheet', !!(await page.$('.cafe-cal-sheet')));
  await page.click('button:has-text("+ Add meeting")');
  await page.fill('input[placeholder="Meeting title"]', 'Smoke meeting');
  await page.click('.modal button[type="submit"]:has-text("Add meeting")');
  await page.waitForTimeout(200);
  check('meeting can be added', (await st()).meetings.some(m => m.title === 'Smoke meeting'));
});

await step('Tags + Folders', async () => {
  await nav('Tags');
  await page.click('.seg button:has-text("A–Z")');
  check('tags sort toggle works', await page.getAttribute('.seg button:has-text("A–Z")', 'aria-pressed') === 'true');
  await nav('Folders');
  await page.click('button:has-text("New folder")');
  await page.fill('input[placeholder="Folder name"]', 'Smoke folder');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  check('folder can be created and its name is visible', (await st()).folders.some(f => f.name === 'Smoke folder') && await page.isVisible('text=Smoke folder'));
});

await step('Admin theme switching', async () => {
  await nav('Admin');
  await page.click('button:has-text("Appearance")');
  check('Appearance explains scenes replace the background in café', !!(await page.$('text=each section\'s scene takes the place of the background image')));
  await page.click('text=Dark');
  await page.waitForTimeout(300);
  check('switching to Dark removes the café frame on Admin', await page.evaluate(() => document.documentElement.dataset.theme) === 'dark' && !(await page.$('.study-cafe')));
  check('background picker returns in Dark', !!(await page.$('text=Paste a link')));
  await nav('Today');
  check('Dark Today: cover banner back, new layout, no Ambience button', !!(await page.$('text=Add cover')) && !!(await page.$('.cafe-board')) && !(await page.$('button:has-text("Ambience")')));
  await nav('Student');
  check('Student Hub keeps its café frame in Dark', !!(await page.$('.study-cafe')));
  await nav('Admin');
  await page.click('button:has-text("Appearance")');
  await page.click('text=Study Café');
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('.main');
  check('Study Café choice persists across reload (no re-migration)', await page.evaluate(() => document.documentElement.dataset.theme) === 'cafe');
});

await step('Student Hub', async () => {
  await nav('Student');
  await page.click('button:has-text("Add course")');
  await page.click('input[placeholder="Course title *"]');
  await page.keyboard.type('Arabic Grammar', { delay: 20 });
  check('course modal keeps focus while typing', await page.$eval('input[placeholder="Course title *"]', el => el.value === 'Arabic Grammar' && document.activeElement === el));
  await page.click('.modal button:has-text("Add course")');
  await page.waitForTimeout(200);
  check('new course opens, ready to add modules', /Arabic Grammar/.test(await page.textContent('.main')) && !!(await page.$('input[aria-label="New module"]')), (await page.textContent('.main')).slice(0, 120));
  await page.click('.cafe-sheet button:has-text("Courses")'); await page.waitForTimeout(150);
  check('course created and shown', !!(await page.$('.cafe-course:has-text("Arabic Grammar")')));
  await page.click('button:has-text("Start 25m focus")');
  check('study timer starts from the hub', !!(await page.$('text=Focusing')));
  check('floating widget hidden on the hub', !(await page.$('div[style*="z-index: 9000"]')));
  await nav('Today');
  check('Today shows the same running timer', !!(await page.$('.cafe-top >> text=Focusing')));
  await page.click('.cafe-top button:has-text("End")');
});

await step('Newer sections', async () => {
  await nav('Work log');
  await page.fill('textarea[aria-label="What happened"]', 'Smoke-test day at work');
  await page.waitForTimeout(150);
  check('Work log saves today\'s entry', (await st()).worklog?.some(e => /Smoke-test day/.test(e.happened)));
  await page.click('.journal-switch button:has-text("Personal")');
  check('Personal | Work switch reaches the Journal', !!(await page.$('textarea[placeholder^="Write whatever"]')));
  await nav('Tasks');
  await page.click('.journal-switch button:has-text("Columns")');
  check('Tasks Columns layout shows priority columns', (await page.$$('.task-col')).length >= 3);
  await page.click('.journal-switch button:has-text("List")');
  await page.click('.cafe-taskcard:has-text("Overdue task") button[title*="rchive"]');
  await page.waitForTimeout(200);
  check('archiving a task puts it in an open archive folder', !!(await page.$('.archive-folder.lvl-week.open .archive-row:has-text("Overdue task")')));
  await nav('Folders');
  check('folders can be moved', !!(await page.$('button[aria-label^="Move "]')));
  await nav('Student');
  await page.click('button:has-text("Handwriting lab")');
  check('Handwriting lab opens from the Student Hub', !!(await page.waitForSelector('.ink-canvas', { timeout: 5000 }).catch(() => null)));
  await page.click('button:has-text("Done")');
});

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
