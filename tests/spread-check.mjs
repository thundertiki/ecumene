// Headless check of Spreads (farming) against a running dev server (npm run dev -- --port 5174): the button and list, the
// legend, dates, taps, links, leaving it, and how quickly it follows a drag. Parts: wide, today, phone, link.
import { launch, wanted } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

async function open(viewport, hash) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && /spread|sweep|WebGL/.test(m.text()) && errors.push(m.text().slice(0, 200)));
  await page.goto(URL + hash);
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  return page;
}
const subject = (page) => page.waitForFunction(() => window.hg.spread() === 'farming', null, { timeout: 30000 });
const text = (page, id) => page.evaluate((i) => document.getElementById(i).textContent.replace(/\s+/g, ' ').trim(), id);
const shown = (page, layer) => page.evaluate((l) => window.hg.globe.map.getLayoutProperty(l, 'visibility') !== 'none', layer);
const tap = async (page, at) => {
  const p = await page.evaluate((a) => window.hg.globe.map.project(a), at);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => !document.getElementById('panel').hidden, null, { timeout: 20000 });
  return text(page, 'panel-body');
};

if (wanted('wide')) {
  const page = await open({ width: 1280, height: 800 }, '#1000/20,40,3.2');
  await page.click('#spreads-btn');
  await page.click('[data-spread="farming"]');
  await subject(page);
  await page.waitForFunction(() => /5,500 BC/.test(document.getElementById('precision').textContent), null, { timeout: 20000 }).catch(() => {});
  check(/^First firm evidence of farming by 5,500 BC · \d+ dated places$/.test(await text(page, 'precision')), `line under the date: ${await text(page, 'precision')}`);
  check(!(await page.evaluate(() => document.getElementById('spread-legend').hidden)), 'the legend shows');
  check(/&spread=farming$/.test(await page.evaluate(() => location.hash)), 'the link carries the subject');
  await page.waitForTimeout(1500);
  check(!(await shown(page, 'borders-fill')) && !(await shown(page, 'peoples-fill')) && (await shown(page, 'borders-line')), 'colours off, outlines on');
  const card = await tap(page, [26.03, 42.48]);
  check(/^Karanovo About 5,5\d0 BC.*Pinhasi and others 2005 \(CC BY 4\.0\)/.test(card), `a dot's card: ${card.slice(0, 120)}`);
  const land = await tap(page, [28, 47]);
  check(/as rated by archaeologists/.test(land) && /ArchaeoGLOBE 2019 \(CC0\)/.test(land), `the land's card: ${land.slice(0, 140)}`);
  await page.click('#next');
  await page.waitForFunction(() => /5,400 BC/.test(document.getElementById('precision').textContent), null, { timeout: 20000 }).catch(() => {});
  check(/5,400 BC/.test(await text(page, 'precision')), 'the next arrow goes a century on');
  // Every date of a drag is drawn. The software renderer here is slow: only that nothing is left out counts.
  const drag = await page.evaluate(async () => {
    let frames = 0;
    const count = () => frames++;
    window.hg.globe.map.on('render', count);
    const box = document.getElementById('ruler').getBoundingClientRect();
    const at = (type, x) => document.getElementById('ruler').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: box.top + 10 }));
    const el = document.getElementById('ruler');
    el.setPointerCapture = () => {};
    at('pointerdown', box.left + 300);
    for (let i = 1; i <= 10; i++) {
      at('pointermove', box.left + 300 - i * 10);
      await new Promise((r) => window.hg.globe.map.once('render', r));
    }
    await new Promise((r) => setTimeout(r, 200));
    at('pointerup', box.left + 200);
    window.hg.globe.map.off('render', count);
    return { frames, line: document.getElementById('precision').textContent };
  });
  check(drag.frames >= 10 && /4,\d00 BC/.test(drag.line), `a drag of ten centuries drew ${drag.frames} frames, to "${drag.line}"`);
  await page.click('#spread-close');
  await page.waitForTimeout(2500);
  check((await page.evaluate(() => window.hg.spread())) === null && (await shown(page, 'borders-fill')), 'closing brings the colours back');
  check(!/farming/.test(await text(page, 'precision')) && !/spread/.test(await page.evaluate(() => location.hash)), 'and the words and the link');
  await page.close();
}

if (wanted('today')) {
  // Farmed land without a dated place near it, and land without crops.
  const page = await open({ width: 1280, height: 800 }, '#2026/60,56,3&spread=farming');
  await subject(page);
  const crops = await tap(page, [44, 53]);
  check(/Cropland (by AD 1|from about)[^.]*\(estimate\)/.test(crops) && /HYDE 3\.3 \(CC BY 3\.0\)/.test(crops), `cropland's card: ${crops.slice(0, 400)}`);
  const bare = await tap(page, [80, 65]);
  check(/less than 1% of the land/.test(bare), `the card of land without crops: ${bare.slice(0, 400)}`);
  await page.close();
}

if (wanted('phone')) {
  const page = await open({ width: 390, height: 800 }, '#-3999/40,25,1.4&spread=farming');
  await subject(page);
  const boxes = await page.evaluate(() => ['spread-legend', 'events-btn', 'spreads-btn', 'tours-btn'].map((i) => {
    const b = document.getElementById(i).getBoundingClientRect();
    return { id: i, l: b.left, t: b.top, r: b.right, b: b.bottom };
  }));
  const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b).map((b) => `${a.id}/${b.id}`));
  check(!over.length && boxes.every((b) => b.l >= 0 && b.r <= 390), `nothing overlaps on a phone (${over})`);
  // A tour ends the subject.
  await page.click('#tours-btn');
  await page.click('.tour-row');
  await page.waitForFunction(() => window.hg.tour(), null, { timeout: 30000 });
  check((await page.evaluate(() => window.hg.spread())) === null, 'a tour closes the subject');
  await page.close();
}

if (wanted('link')) {
  const page = await open({ width: 800, height: 700 }, '#-7999&spread=farming');
  await subject(page);
  check(/by 8,000 BC/.test(await text(page, 'precision')), 'a link opens the subject on its date');
  await page.evaluate(() => window.hg.goTo({ name: 'France', tier: 'B', key: '220', date: '1914-07-28', span: '' }));
  await page.waitForFunction(() => window.hg.spread() === null, null, { timeout: 30000 }).catch(() => {});
  check((await page.evaluate(() => window.hg.spread())) === null, 'going to a country closes the subject');
  await page.close();
  const bad = await open({ width: 800, height: 700 }, '#1914-07-28&spread=nothing');
  await bad.waitForFunction(() => !/spread/.test(location.hash), null, { timeout: 20000 }).catch(() => {});
  check((await bad.evaluate(() => window.hg.spread())) === null && !/spread/.test(await bad.evaluate(() => location.hash)), 'an unknown subject shows the normal map');
  await bad.close();
}

check(!errors.length, `no page errors ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
process.exit(fail ? 1 : 0);
