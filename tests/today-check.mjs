// Headless check of the opening date, the capitals and the month and day picker on a phone, against a running dev server
// (npm run dev -- --port 5174). Parts: opening, event, links, capitals, picker (`node tests/today-check.mjs picker` runs one).
// HG_SHOTS=<folder> saves pictures.
import { launch, wanted } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const shotDir = process.env.HG_SHOTS;
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

/** The app as opened on this day. */
async function open(day, hash = '', options = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, ...options });
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(`${day}T12:00:00`));
  await page.goto(URL + hash);
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  return page;
}
const shot = (page, name) => shotDir && page.screenshot({ path: `${shotDir}/today-${name}.png` });
/** Not page.tap(): it waits for still frames, which take many seconds while the map draws in software. */
const press = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const date = (page) => page.evaluate(() => document.getElementById('date-input').value);
const shown = (page, sel) => page.evaluate((s) => document.querySelector(s).offsetHeight > 0, sel);
const cardTitle = (page) => page.waitForFunction(() => !document.getElementById('panel').hidden && document.querySelector('#panel h2')?.textContent, null, { timeout: 60000 })
  .then((h) => h.jsonValue()).catch(() => null);

async function opening() {
  const page = await open('2026-12-24');
  check((await date(page)) === '24 Dec 1951', `opens on a border change of this day (${await date(page)})`);
  const strip = await page.evaluate(() => document.getElementById('today-open').textContent);
  check((await shown(page, '#peek-today')) && !(await shown(page, '#peek-hint')) && /1951.*Libya/.test(strip), `the strip says what happened (${strip})`);
  const at = await page.evaluate(() => { const m = window.hg.globe.map; const p = m.project([17, 27]); return { x: p.x, y: p.y }; });
  check(at.x > 60 && at.x < 330 && at.y > 60 && at.y < 600, `the place faces the visitor (${Math.round(at.x)}, ${Math.round(at.y)})`);
  await shot(page, 'borders');
  await press(page, '#today-open');
  check((await cardTitle(page)) === 'Libya', `tapping the strip opens the card (${await cardTitle(page)})`);
  await page.evaluate(() => window.hg.setDate('1960-01-01'));
  await page.waitForTimeout(300);
  check(!(await shown(page, '#peek-today')) && (await shown(page, '#peek-hint')), 'another date brings the usual hint back');
  await page.close();
}

async function event() {
  const page = await open('2026-07-01');
  check((await date(page)) === '1 Jul 1916', `opens on an event of this day (${await date(page)})`);
  await page.waitForFunction(() => window.hg.globe.map.querySourceFeatures('events').some((f) => f.properties.rank === 0 && f.properties.label === 'Battle of the Somme'), null, { timeout: 30000 }).then(() => check(true, 'its dot is the first to show'), () => check(false, 'its dot is the first to show'));
  await shot(page, 'event');
  await press(page, '#today-open');
  check((await cardTitle(page)) === 'Battle of the Somme', `tapping the strip opens the event (${await cardTitle(page)})`);
  await page.close();
}

async function links() {
  const link = await open('2026-12-24', '#1914-07-28/10,45,3.0');
  check((await date(link)) === '28 Jul 1914' && !(await shown(link, '#peek-today')), 'a shared link opens on its own date, without the strip');
  await link.close();
  const wide = await open('2026-07-01', '', { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  check(await shown(wide, '#peek-today'), 'a wide screen shows the strip too');
  await press(wide, '#today-close');
  check(!(await shown(wide, '#peek')), 'its ✕ hides it');
  await wide.close();
}

async function capitals() {
  const page = await open('2026-12-24', '#1500/25,41,4.5');
  /** Names of the capitals the filter lets through. */
  const names = () => page.evaluate(() => { const m = window.hg.globe.map; return [...new Set(m.querySourceFeatures('capitals', { filter: m.getFilter('capitals') }).map((f) => f.properties.name))]; });
  const wait = (want) => page.waitForFunction((want) => { const m = window.hg.globe.map; return m.querySourceFeatures('capitals', { filter: m.getFilter('capitals') }).some((f) => f.properties.name === want); }, want, { timeout: 30000 }).catch(() => {});
  await wait('Constantinople');
  const old = await names();
  check(old.includes('Constantinople') && !old.includes('Angora'), `1500 has the names of the time (${old.join(', ')})`);
  await page.evaluate(() => Promise.race([new Promise((r) => window.hg.globe.map.once('idle', r)), new Promise((r) => setTimeout(r, 4000))]));
  await shot(page, 'capitals');
  const at = await page.evaluate(() => { const p = window.hg.globe.map.project([28.96, 41.01]); return { x: p.x, y: p.y }; });
  await page.touchscreen.tap(at.x, at.y);
  check((await cardTitle(page)) === 'Constantinople', `tapping one opens its card (${await cardTitle(page)})`);
  check(/Ottoman Empire.*Now Istanbul/s.test(await page.evaluate(() => document.querySelector('#panel .meta').textContent)), 'the card says whose capital, and the name now');
  await shot(page, 'capital-card');
  await page.evaluate(() => window.hg.setDate('1925-01-01'));
  await wait('Angora');
  check(!(await names()).includes('Constantinople') && (await names()).includes('Angora'), '1925: Angora, no longer Constantinople');
  check((await page.evaluate(() => window.hg.globe.map.getLayer('capitals').minzoom)) >= 3, 'none from far away');
  await page.close();
}

async function picker() {
  const page = await open('2026-12-24', '#1914-07-28/-140,-40,6.0'); // open sea: quick to draw
  const cdp = await page.context().newCDPSession(page);
  const box = await page.locator('#date-input').boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const hold = async (ms) => {
    // A busy page would see the finger go down and up at once.
    await page.waitForFunction(() => window.hg.globe.map.loaded(), null, { polling: 200 }).catch(() => {});
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(200);
  };
  const isOpen = () => page.evaluate(() => document.getElementById('day-picker').open);
  await hold(800);
  check(await isOpen(), 'holding the date opens the picker, and lifting the finger leaves it open');
  check(await page.evaluate(() => document.activeElement.id !== 'date-input'), 'the keyboard stays away');
  await shot(page, 'picker');
  const fit = await page.evaluate(() => { const r = document.getElementById('day-picker').getBoundingClientRect(); const b = document.querySelector('.days button').getBoundingClientRect(); return { left: r.left, right: innerWidth - r.right, top: r.top, bottom: innerHeight - r.bottom, w: b.width, h: b.height, scroll: document.getElementById('day-picker').scrollHeight - document.getElementById('day-picker').clientHeight }; });
  check(fit.left >= 0 && fit.right >= 0 && fit.top >= 0 && fit.bottom >= 0 && fit.w >= 40 && fit.h >= 44 && fit.scroll <= 0, `it fits, with days big enough to tap (${JSON.stringify(fit)})`);
  await press(page, '.months button:nth-child(2)');
  check((await isOpen()) && (await date(page)) === '28 Feb 1914' && (await page.locator('.days button').count()) === 28, `a month applies at once (${await date(page)})`);
  await press(page, '.days button:nth-child(5)');
  check(!(await isOpen()) && (await date(page)) === '5 Feb 1914', `a day applies and closes (${await date(page)})`);
  await page.evaluate(() => window.hg.setDate('1700-03'));
  await hold(800);
  check((await isOpen()) && (await page.locator('.days').count()) === 0, '1700 offers months only');
  await press(page, '.months button:nth-child(12)');
  check(!(await isOpen()) && (await date(page)) === 'Dec 1700', `a month there closes it (${await date(page)})`);
  await page.evaluate(() => window.hg.setDate('1200'));
  await hold(800);
  const told = await page.waitForFunction(() => /1500/.test(document.getElementById('toast').textContent), null, { polling: 200, timeout: 10000 }).then(() => true, () => false);
  check(!(await isOpen()) && told, 'a year alone (1200) says from when there are months');
  await page.touchscreen.tap(point.x, point.y);
  check(await page.evaluate(() => document.activeElement.id === 'date-input'), 'a tap still lets you type');
  await page.close();
}

for (const part of [opening, event, links, capitals, picker]) if (wanted(part.name)) await part().catch((e) => check(false, `${part.name}: ${e.message}`));
console.log(errors.length ? errors : 'no page errors');
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
