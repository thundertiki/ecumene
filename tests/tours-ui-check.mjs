// Headless check of guided tours against a running dev server (npm run dev -- --port 5174).
// TOUR (default "sample", served from tests/fixtures) names the tour. The bloc checks need a tour with blocs.
// Parts: phone, wide, links, real (`node tests/tours-ui-check.mjs links` runs one).
import { launch, wanted } from './browser.mjs';
import { readFileSync } from 'node:fs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const TOUR = process.env.TOUR || 'sample';
const SHOTS = process.env.SHOTS; // optional folder for screenshots
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

// The sample tour (blocs, treaty lines, a flat stop) is a test fixture: serve it as if it were listed.
const SAMPLE = readFileSync(new globalThis.URL('./fixtures/sample-tour.json', import.meta.url), 'utf-8');
async function serveSample(page) {
  const s = JSON.parse(SAMPLE);
  const items = s.sections.reduce((n, x) => n + 1 + x.items.length, 0);
  await page.route('**/data/tours/index.json', async (route) => {
    const res = await route.fetch();
    const list = await res.json();
    route.fulfill({ response: res, json: [...list, { id: s.id, title: s.title, years: s.years, summary: s.summary, items }] });
  });
  await page.route('**/data/tours/sample.json', (route) => route.fulfill({ contentType: 'application/json', body: SAMPLE }));
}

async function open(width, hash = '') {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  page.on('pageerror', (e) => errors.push(`${width}px: ${e.message}`));
  if (TOUR === 'sample') await serveSample(page);
  await page.goto(URL + hash);
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  return page;
}
const tourState = (page) => page.evaluate(() => window.hg.tour());
/** The stop is on the map and its flight has landed. */
const idle = (page) => page.waitForFunction(() => window.hg.tourReady() && !window.hg.globe.map.isMoving(), null, { timeout: 60000 }).then(() => page.waitForTimeout(300));
/** Map state the tour put on the borders: features with a bloc colour or a highlight, the arrows, the projection. */
const mapState = (page) => page.evaluate(() => {
  const g = window.hg.globe;
  const ids = (g.current?.features ?? []).map((f) => f.id);
  const st = ids.map((id) => g.map.getFeatureState({ source: 'borders', id }));
  const arrows = g.map.querySourceFeatures('tour-arrows').length;
  return { blocs: st.filter((s) => s.bloc).length, hl: st.filter((s) => s.hl).length, arrows, proj: g.map.getProjection()?.type ?? 'globe' };
});

for (const width of [390, 1280]) {
  if (!wanted(width === 390 ? 'phone' : 'wide')) continue;
  const page = await open(width);
  const tag = `${width}px:`;
  check(await page.isVisible('#tours-btn'), `${tag} the top bar has Tours`);
  await page.click('#tours-btn');
  await page.waitForSelector('.tour-row');
  check(await page.locator('.tour-row').count() >= 1, `${tag} Tours opens the list`);
  const row = await page.evaluate((id) => fetch('data/tours/index.json').then((r) => r.json()).then((l) => l.findIndex((t) => t.id === id)), TOUR);
  await page.locator('.tour-row').nth(row).click();
  await page.waitForFunction(() => window.hg.tour());
  check((await tourState(page)).id === TOUR, `${tag} picking a tour opens it`);
  check(await page.locator('.tour-sec').count() >= 1, `${tag} the tour shows its sections`);

  // First item: date and link follow it.
  await page.locator('.tour-item').nth(1).click();
  await page.waitForFunction(() => /^#tour=/.test(location.hash) && location.hash.split('/').length === 2);
  const s1 = await tourState(page);
  check((await page.evaluate(() => location.hash)) === `#tour=${s1.id}/${s1.stop}`, `${tag} link is #tour=<tour>/<stop>`);
  await idle(page);

  // Three quick ▶ taps: the map ends on the stop three ahead, with that stop's map state.
  const start = await page.evaluate(() => Number(document.querySelector('.tour-nav .count').textContent.split('/')[0]));
  for (let i = 0; i < 3; i++) await page.click('.tour-nav button[aria-label="Next stop"]');
  await page.waitForFunction((n) => document.querySelector('.tour-nav .count')?.textContent.startsWith(`${n} /`), start + 3);
  await idle(page);
  const want = await page.evaluate(async () => {
    const st = window.hg.tour();
    const t = await fetch(`data/tours/${st.id}.json`).then((r) => r.json());
    const stop = t.sections.flatMap((s) => [s, ...s.items]).find((s) => s.id === st.stop);
    return { iso: stop.date, flat: stop.view === 'flat', blocs: Boolean(stop.blocs), hl: (stop.highlight ?? []).length };
  });
  const got = await page.evaluate(() => window.hg.pick().iso);
  check(got === want.iso,`${tag} after quick ▶ taps the borders show the last stop's date (${got} vs ${want.iso})`);
  const ms = await mapState(page);
  check((ms.proj === 'mercator') === want.flat, `${tag} flat view follows the stop (${ms.proj})`);
  check((ms.blocs > 0) === want.blocs, `${tag} bloc shading follows the stop (${ms.blocs})`);
  check((ms.hl > 0) === (want.hl > 0), `${tag} highlight follows the stop (${ms.hl})`);

  // Back and Next never scroll out of sight, and on a phone the date bar makes room for the tour.
  const fit = await page.evaluate(() => {
    const r = document.querySelector('.tour-nav button[aria-label="Next stop"]').getBoundingClientRect();
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { next: at?.getAttribute('aria-label') === 'Next stop', bar: document.querySelector('.timebar').offsetHeight };
  });
  check(fit.next, `${tag} Next is on screen without scrolling`);
  check(width > 640 || fit.bar === 0, `${tag} the date bar is hidden during a tour on a phone (${fit.bar})`);
  if (width <= 640) {
    // Text swiped away: the strip that is left still steps through the tour.
    await page.evaluate(() => { document.getElementById('panel').hidden = true; });
    const was = await tourState(page);
    await page.click('#peek-next');
    await page.waitForFunction((id) => window.hg.tour().stop !== id, was.stop);
    check(await page.isHidden('#panel'), `${tag} stepping from the strip keeps the text closed`);
    await page.click('#peek-prev');
    await page.waitForFunction((id) => window.hg.tour().stop === id, was.stop);
    await page.click('#peek-open');
    check(await page.isVisible('.tour-nav'), `${tag} the strip reopens the text`);
    await idle(page);
  }

  // Walk on until a stop with blocs, so exiting has something to clear.
  for (let i = 0; i < 6 && !(await mapState(page)).blocs; i++) {
    if (await page.isDisabled('.tour-nav button[aria-label="Next stop"]')) break;
    await page.click('.tour-nav button[aria-label="Next stop"]');
    await idle(page);
  }
  const shaded = await mapState(page);
  check(shaded.blocs > 0 && shaded.hl > 0, `${tag} a later stop shades blocs and outlines its polity (${shaded.blocs}, ${shaded.hl})`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/tour-${width}.png`, scale: 'css' });

  // A polity tapped during the tour opens its card with Back to tour; Back returns to the same stop.
  const before = await tourState(page);
  const pt = await page.evaluate(() => {
    const m = window.hg.globe.map;
    const f = window.hg.globe.current.features.find((x) => m.getFeatureState({ source: 'borders', id: x.id }).bloc);
    if (!f) return null;
    const c = m.project(m.getCenter());
    const hits = m.queryRenderedFeatures({ layers: ['borders-fill'] }).filter((x) => x.id === f.id);
    if (!hits.length) return { x: c.x, y: c.y };
    // A point inside that polity: try a grid until one hits it.
    const r = m.getCanvas().getBoundingClientRect();
    for (let y = 80; y < r.height - 200; y += 12) for (let x = 12; x < r.width - 12; x += 12) {
      const q = m.queryRenderedFeatures([x, y], { layers: ['borders-fill', 'events', 'human-sites', 'tour-arrows', 'tour-arrows-label'] });
      if (q.length && q[0].layer.id === 'borders-fill' && q[0].id === f.id) return { x, y };
    }
    return { x: c.x, y: c.y };
  });
  if (pt) {
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(500);
    check(await page.isVisible('#back-to-tour'), `${tag} a polity card during a tour has Back to tour`);
    check(JSON.stringify(await tourState(page)) === JSON.stringify(before), `${tag} the tour stays open under the card`);
    await page.click('#back-to-tour');
    check(await page.isVisible('#view-tour .tour-nav'), `${tag} Back to tour returns to the stop`);
  } else check(false, `${tag} found a shaded polity to tap`);

  // ✕ ends the tour and clears everything.
  await page.click('#panel-close');
  await page.waitForTimeout(400);
  const after = await mapState(page);
  check(!(await tourState(page)), `${tag} ✕ ends the tour`);
  check(after.proj === 'globe' && !after.blocs && !after.hl && !after.arrows, `${tag} ✕ clears shading, highlight, lines and flat view`);
  check(/^#-?\d/.test(await page.evaluate(() => location.hash)), `${tag} the normal link is back`);

  // Moving through time during a tour ends it.
  await page.click('#tours-btn');
  await page.waitForSelector('.tour-row');
  await page.locator('.tour-row').nth(row).click();
  await page.waitForFunction(() => window.hg.tour());
  await page.evaluate(() => {
    const el = document.getElementById('strip'), { left } = el.getBoundingClientRect();
    el.setPointerCapture = () => {};
    for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, { clientX: left + 100, pointerId: 1 }));
  });
  await page.waitForTimeout(300);
  check(!(await tourState(page)), `${tag} moving through time ends the tour`);
  await page.close();
}

// Links: a good link opens the stop; a bad one starts normally with a toast.
if (wanted('links')) {
  const page = await open(1280, `#tour=${TOUR}`);
  await page.waitForFunction(() => window.hg.tour(), null, { timeout: 60000 }).catch(() => {});
  check(Boolean(await tourState(page)), 'a #tour= link opens the tour');
  await page.close();
  const bad = await open(1280, '#tour=nope/x');
  await bad.waitForFunction(() => /Tour not found/.test(document.getElementById('toast').textContent), null, { timeout: 60000 }).catch(() => {});
  check(!(await tourState(bad)), 'an unknown tour link does not open a tour');
  check(/Tour not found/.test(await bad.evaluate(() => document.getElementById('toast').textContent)), 'an unknown tour link says "Tour not found"');
  await bad.close();
}

// Real tours: borders from slow and fast snapshot files must not land out of order, and the camera must reach the stop.
if (wanted('real')) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(`race: ${e.message}`));
  // The file from AD 500 on answers slowly; the one with AD 439 is already loaded when we step back to it.
  await page.route('**/borders/s/500.json', async (route) => { await new Promise((r) => setTimeout(r, 1500)); route.continue(); });
  await page.goto(URL + '#tour=rome/vandals');
  await page.waitForFunction(() => window.hg?.tour()?.stop === 'vandals' && window.hg.globe.map.loaded(), null, { timeout: 60000 });
  await idle(page);
  await page.click('.tour-nav button[aria-label="Next stop"]'); // to AD 500 (slow)
  await page.waitForTimeout(100);
  await page.click('.tour-nav button[aria-label="Previous stop"]'); // back to AD 439 (cached)
  await page.waitForFunction(() => window.hg.tour()?.stop === 'vandals' && window.hg.tourReady(), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500); // longer than the slow file takes
  const shown = await page.evaluate(() => {
    const { globe, pick } = window.hg;
    return { file: globe.shownFile, want: pick().file, hl: globe.hlIds.map((id) => globe.current.features[id].properties.NAME).join() };
  });
  check(shown.file.endsWith(shown.want) && shown.want === 's/1.json', `quick ▶ ◀ across files leaves the right borders (${shown.file} vs ${shown.want})`);
  check(shown.hl === 'Vandal Kingdom', `and the stop's highlight survives (${shown.hl})`);
  await page.close();
}
for (const [width, how] of wanted('real') ? [[390, 'link'], [390, 'list']] : []) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  page.on('pageerror', (e) => errors.push(`camera: ${e.message}`));
  await page.goto(URL + (how === 'link' ? '#tour=rome/east-west' : ''));
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  if (how === 'list') {
    await page.click('#tours-btn');
    await page.waitForSelector('.tour-row');
    await page.locator('.tour-row').first().click(); // Rome: its first stop is the section intro
  }
  await page.waitForFunction(() => window.hg.tour(), null, { timeout: 60000 });
  await idle(page);
  const cam = await page.evaluate(async () => {
    const st = window.hg.tour();
    const t = await fetch(`data/tours/${st.id}.json`).then((r) => r.json());
    const s = t.sections.flatMap((x) => [x, ...x.items]).find((x) => x.id === st.stop);
    const c = window.hg.globe.map.getCenter();
    const { zoomFor } = await import('/src/tours.ts');
    return { want: { ...s.camera, zoom: zoomFor(s.camera.zoom, innerWidth <= 640) }, got: [c.lng, c.lat], zoom: window.hg.globe.map.getZoom() };
  });
  const near = Math.abs(cam.got[0] - cam.want.center[0]) < 1.5 && Math.abs(cam.got[1] - cam.want.center[1]) < 1.5 && Math.abs(cam.zoom - cam.want.zoom) < 0.3;
  check(near, `${width}px (${how}): the camera reaches the stop (${cam.got.map((n) => n.toFixed(1))} z${cam.zoom.toFixed(1)} vs ${cam.want.center} z${cam.want.zoom})`);
  await page.close();
}

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
console.log(fail ? `${fail} FAILED` : 'ALL PASS');
process.exit(fail ? 1 : 0);
