// Headless check of the borders before 1886: states over fainter peoples, their cards, old share links and Next change
// (against a running dev server, npm run dev -- --port 5174). Parts: map, links.
import { launch, wanted } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

async function open(hash, viewport = { width: 1000, height: 700 }) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(URL + hash);
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  return page;
}
const card = (page) => page.evaluate(() => ({
  title: document.getElementById('panel').hidden ? null : document.querySelector('#panel h2')?.textContent,
  meta: document.querySelector('#panel .meta')?.innerText ?? '',
  text: document.querySelector('#wiki .summary')?.textContent ?? '',
}));
const cardOpen = (page) => page.waitForFunction(() => !document.getElementById('panel').hidden && document.querySelector('#wiki')?.textContent.trim() !== 'Loading…' && document.querySelector('#panel h2')?.textContent, null, { timeout: 30000 }).catch(() => {});

if (wanted('map')) {
  const page = await open('#750/20,10,2.5');
  const layers = () => page.evaluate(() => {
    const m = window.hg.globe.map;
    const count = (id) => JSON.stringify(m.getFilter(id)) === '["boolean",false]' ? 0 : new Set(m.querySourceFeatures('borders', { filter: m.getFilter(id) }).map((f) => f.properties.NAME ?? f.properties.gwcode ?? f.properties.name)).size;
    return { states: count('borders-fill'), peoples: count('peoples-fill'), precision: document.getElementById('precision').textContent };
  });
  const settle = () => page.waitForFunction(() => window.hg.globe.map.isSourceLoaded('borders'), null, { timeout: 30000 }).then(() => page.waitForTimeout(500));
  await settle();
  let l = await layers();
  check(l.states > 30 && l.peoples > 5, `750 has states and peoples (${l.states}, ${l.peoples})`);
  check(l.precision === 'Borders in AD 750 · peoples c. AD 700', `750 says how exact it is (${l.precision})`);
  // A tap on a people, then on a state.
  for (const [at, title, meta] of [[[20, -10], 'Khoisan', 'Approximate area, from a map of c. AD 700'], [[45, 22], 'Umayyad Caliphate', 'These borders:']]) {
    const p = await page.evaluate((at) => { window.hg.globe.map.jumpTo({ center: at, zoom: 3 }); const { x, y } = window.hg.globe.map.project(at); return { x, y }; }, at);
    await page.waitForTimeout(1500);
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction((t) => document.querySelector('#panel h2')?.textContent === t, title, { timeout: 20000 }).catch(() => {});
    await cardOpen(page);
    const c = await card(page);
    check(c.title === title && c.meta.includes(meta), `a tap opens ${title} (${c.title}: ${c.meta.replace(/\n/g, ', ')})`);
    check(c.text.length > 40, `${title} has a Wikipedia summary`);
  }
  // Next change goes to the next year in which a state changes, and names it.
  await page.evaluate(() => window.hg.setDate('1805'));
  await settle();
  await page.click('#next-change');
  await page.waitForFunction(() => /^Changed:/.test(document.getElementById('toast').textContent), null, { timeout: 20000 }).catch(() => {});
  const n = await page.evaluate(() => [document.getElementById('date-input').value, document.getElementById('toast').textContent]);
  check(n[0] === 'Jan 1806' && n[1].startsWith('Changed:'), `Next change from 1805: ${n.join(', ')}`);
  // Dragging the slider quickly: the map changes on the way (a test machine without a graphics card manages few) and ends on the
  // last date. Layers that mark nothing must be off: each visible one is built again at every change of date.
  const off = await page.waitForFunction(() => ['borders-flash', 'borders-hl', 'borders-hl-glow', 'borders-bloc'].every((id) => window.hg.globe.map.getLayoutProperty(id, 'visibility') === 'none'), null, { timeout: 10000 }).then(() => true, () => false);
  check(off, 'the outline of what changed goes off again, and no unused layer is on');
  for (const [from, to] of [['1500', '1880'], ['1900-01-01', '2000-01-01']]) {
    const d = await page.evaluate(async ([from, to]) => {
      const m = window.hg.globe.map, s = document.getElementById('slider'), sleep = (t) => new Promise((r) => setTimeout(r, t));
      const at = async (d) => { await window.hg.setDate(d); await sleep(1500); return Number(s.value); };
      const end = await at(to), start = await at(from);
      const drawn = new Set(), now = () => String(window.hg.globe.filtered.now);
      m.on('data', (e) => e.sourceId === 'borders' && e.tile && drawn.add(now()));
      const t0 = performance.now();
      for (let f = 0; f < 1; f = (performance.now() - t0) / 4000) {
        s.value = Math.round(start + (end - start) * f);
        s.dispatchEvent(new Event('input'));
        await sleep(16);
      }
      const during = drawn.size;
      await sleep(3000);
      const p = window.hg.pick();
      return { during, last: now(), want: String(p.at ?? p.iso) };
    }, [from, to]);
    check(d.during >= 1 && d.last === d.want, `dragging ${from} to ${to} redraws on the way and ends on the last date (${JSON.stringify(d)})`);
  }
  // Across the edges of the data: snapshots alone before 3400 BC, day-exact borders from 1886.
  for (const [date, peoples, words] of [['4000 BC', false, 'snapshot'], ['3000 BC', true, 'Borders in 3,000 BC'], ['1885-12', true, 'Borders in 1885'], ['1886-01-01', false, 'Borders on this day'], ['2024-01-01', false, 'Present-day']]) {
    await page.evaluate((d) => window.hg.setDate(d), date);
    await settle();
    l = await layers();
    check(l.states > 0 && l.peoples > 0 === peoples && l.precision.includes(words), `${date}: ${JSON.stringify(l)}`);
  }
  await page.close();
}

if (wanted('links')) {
  // Links shared while the map before 1886 was a snapshot name places by the snapshot's names.
  for (const [hash, title] of [
    ['#1650/110,38,3/Manchu%20Empire', 'Qing Dynasty'], ['#1700/3,47,4/France', 'Kingdom of France'], ['#1279/60,50,2.5/Great%20Khanate', 'Mongol Empire'],
    ['#100/12,42,3/Roman%20Empire', 'Roman Empire'], ['#750/20,-10,3/Khoisan', 'Khoisan'], ['#1914-07-28/2,47,4/220', 'French Third Republic'],
  ]) {
    const page = await open(hash);
    await cardOpen(page);
    const c = await card(page);
    check(c.title === title, `${decodeURIComponent(hash)} opens ${title} (${c.title})`);
    await page.close();
  }
  const phone = await open('#1250/60,45,1.8', { width: 320, height: 700 });
  const fits = await phone.evaluate(() => { const r = document.getElementById('precision').getBoundingClientRect(), b = document.querySelector('.timebar').getBoundingClientRect(); return r.left >= b.left && r.right <= b.right && document.documentElement.scrollWidth <= innerWidth && r.height; });
  check(fits > 0 && fits < 40, `320 px: the words on precision fit (${fits} px high)`);
  await phone.close();
}

console.log(errors.length ? errors : 'no page errors');
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
