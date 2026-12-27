// Headless check of the "what changed" outline against a running dev server (npm run dev -- --port 5174).
import { launch } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(URL + '#1914-07-28');
await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
await page.evaluate(() => window.hg.setDate('1990-10-02'));
await page.waitForTimeout(1500);
await page.click('#next');
await page.waitForFunction(() => /^Changed:/.test(document.getElementById('toast').textContent) && !document.getElementById('toast').hidden, null, { timeout: 60000 }).catch(() => {});
const r = await page.evaluate(() => {
  const g = window.hg.globe;
  const flashed = g.current.features.filter((f) => g.map.getFeatureState({ source: 'borders', id: f.id }).flash).length;
  return { date: document.getElementById('date-input').value, toast: document.getElementById('toast').textContent, flashed };
});
// From the last day of a year to the first of the next: Cameroon became independent on 1 January 1960.
for (const day of ['1959-12-31', '1960-01-01']) {
  await page.fill('#date-input', day);
  await page.press('#date-input', 'Enter');
  await page.waitForTimeout(1500);
}
await page.waitForFunction(() => /Cameroon/.test(document.getElementById('toast').textContent), null, { timeout: 30000 }).catch(() => {});
r.newYear = await page.textContent('#toast');
const ok = /Germany/.test(r.toast) && r.flashed > 0 && /^Changed:.*Cameroon/.test(r.newYear);
console.log(ok ? 'PASS' : 'FAIL', JSON.stringify(r), errors);
if (process.argv[2]) await page.screenshot({ path: process.argv[2] }).catch(() => {});
await browser.close();
process.exit(ok && !errors.length ? 0 : 1);
