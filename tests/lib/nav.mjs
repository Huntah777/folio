/* Navigate the app by section name, the way a person would click the sidebar:
   pages that live inside a section (Tags in Today, Folders in Notes, Work log in
   Journal, Handwriting lab in Study) open their section first. */
export const NAV = { Today: 'today', Notes: 'notes', Journal: 'journal', 'Work log': 'work', Tasks: 'tasks', Calendar: 'calendar', Tags: 'tags', Folders: 'folders',
  Student: 'student', Study: 'student', Admin: 'admin', Settings: 'admin', 'Handwriting lab': 'ink' };
const PARENT = { folders: 'notes', tags: 'today', work: 'journal', ink: 'student' };
export async function go(page, label) {
  const v = NAV[label] || label;
  if (PARENT[v] && !(await page.$(`.sidebar [data-nav="${v}"]`))) await page.click(`.sidebar [data-nav="${PARENT[v]}"]`);
  await page.click(`.sidebar [data-nav="${v}"]`);
}
