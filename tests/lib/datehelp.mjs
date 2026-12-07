/* Drive Folio's own date picker: open the button whose aria-label starts with
   `label`, step months until the day is shown, click it. */
export async function pickDate(page, label, key, scope = '') {
  await page.click(`${scope} button[aria-label^="${label}"]`.trim());
  for (let i = 0; i < 30; i++) {
    const cell = page.locator(`button[data-k="${key}"]`);
    if (await cell.count()) { await cell.first().click(); return; }
    const [y, m] = key.split('-').map(Number);
    const shown = await page.evaluate(() => { const t = [...document.querySelectorAll('span')].find(s => /^[A-Z][a-z]+ \d{4}$/.test(s.textContent)); return t ? t.textContent : null; });
    const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const [mn, yr] = (shown || '').split(' ');
    const cur = Number(yr) * 12 + MONTHS.indexOf(mn), want = y * 12 + (m - 1);
    await page.click(cur < want ? 'button[aria-label="Next month"]' : 'button[aria-label="Previous month"]');
  }
  throw new Error('could not reach ' + key);
}
export const dateValue = (page, label, scope = '') => page.getAttribute(`${scope} button[aria-label^="${label}"]`.trim(), 'data-value');
