// Headless check of the event dots against a running dev server (npm run dev -- --port 5174): a handful from far away,
// more when zoomed in, and a tapped dot stays while its card opens. Usage: node tests/events-check.mjs [shotDir]
import { launch } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const shotDir = process.argv[2];
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(URL + '#1914-07-28/10,45,1.4');
await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });

/** The dots drawn, once the map has drawn the same ones twice in a row. Off-screen ones are not counted. */
const dots = async () => {
  let before = '';
  for (const t = Date.now(); Date.now() - t < 60000; await page.waitForTimeout(400)) {
    const got = await page.evaluate(() => {
      const m = window.hg.globe.map;
      if (m.isMoving() || !m.isSourceLoaded('events')) return null;
      // Not queryRenderedFeatures: over the whole view it misses features on the globe (docs/dead-ends.md).
      const seen = new Map();
      for (const f of m.querySourceFeatures('events', { filter: m.getFilter('events') })) {
        const at = m.project(f.geometry.coordinates);
        const onScreen = at.x >= 0 && at.y >= 0 && at.x <= innerWidth && at.y <= innerHeight;
        if (onScreen && !m.transform.isLocationOccluded(new m.transform.center.constructor(...f.geometry.coordinates))) seen.set(f.properties.label, { rank: f.properties.rank, at: { x: at.x, y: at.y } });
      }
      return [...seen].map(([label, v]) => ({ label, ...v })).sort((a, b) => a.rank - b.rank);
    });
    const now = JSON.stringify(got?.map((d) => d.label));
    if (got?.length && now === before) return got;
    before = now;
  }
  return [];
};
const shot = (name) => shotDir && page.screenshot({ path: `${shotDir}/events-${name}.png` });

const far = await dots();
check(far.length >= 3 && far.length <= 12, `1914 from far away shows a handful (${far.length}: ${far.map((d) => d.label).join(', ')})`);
await shot('far');
await page.evaluate(() => window.hg.globe.map.jumpTo({ center: [10, 48], zoom: 4 }));
const near = await dots();
const added = near.filter((d) => !far.some((f) => f.label === d.label));
check(added.length >= 3, `zooming in to Europe adds dots (${added.length} of ${near.length} are new)`);
await shot('near');

// Opening a card on a phone zooms the map out by 0.3: just past a step, the tapped dot must still be there.
await page.evaluate(() => window.hg.globe.map.jumpTo({ center: [10, 48], zoom: 4.05 }));
const seen = await dots();
const last = seen.filter((d) => d.at.x > 40 && d.at.x < 350 && d.at.y > 120 && d.at.y < 450).pop();
if (last) {
  await page.mouse.click(last.at.x, last.at.y);
  await page.waitForFunction(() => !document.getElementById('panel').hidden && document.querySelector('#panel h2')?.textContent, null, { timeout: 60000 }).catch(() => {});
  const title = await page.evaluate(() => document.querySelector('#panel h2')?.textContent);
  check(seen.some((d) => d.label === title), `tapping a dot opens its card (${title})`);
  await page.waitForFunction(() => window.hg.globe.map.getZoom() < 3.9 && !window.hg.globe.map.isMoving(), null, { timeout: 60000 }).catch(() => {});
  const after = await dots();
  check(after.some((d) => d.label === title), 'the tapped dot stays while its card is open');
  await shot('card');
} else check(false, 'found a dot to tap');

console.log(errors.length ? errors : 'no page errors');
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
