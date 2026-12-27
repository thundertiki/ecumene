// Headless check of the date bar against a running dev server (npm run dev -- --port 5174): its layout, the arrows, the
// ruler, the strip, Play, and that the map follows a quick drag through every stretch of history.
// Parts: layout, controls, drag.
import { readFileSync } from 'node:fs';
import { launch, wanted } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const { states } = JSON.parse(readFileSync(new globalThis.URL('../public/data/borders/index.json', import.meta.url), 'utf8'));
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

async function open(hash, viewport) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL + hash);
  await page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 60000 });
  return page;
}
const date = (page) => page.inputValue('#date-input');
const atRest = (page) => page.waitForFunction(() => !window.hg.globe.quick.on, null, { timeout: 30000 }).then(() => true, () => false);

if (wanted('layout')) {
  for (const width of [320, 360, 390, 1280]) {
    const page = await open('#1914-07-28', { width, height: 800 });
    const l = await page.evaluate(() => {
      const bar = document.querySelector('.timebar').getBoundingClientRect();
      const inside = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.left >= bar.left && r.right <= bar.right && r.bottom <= bar.bottom; };
      const tall = (id) => document.getElementById(id).getBoundingClientRect().height;
      const input = document.getElementById('date-input');
      return {
        inside: ['play', 'prev', 'date-input', 'next', 'speed', 'precision', 'ruler', 'strip'].filter((id) => !inside(id)),
        dateFits: input.scrollWidth <= input.clientWidth, touch: Math.min(tall('ruler'), tall('strip')), bar: bar.height,
        page: document.documentElement.scrollWidth <= innerWidth,
        drawn: ['ruler', 'strip'].every((id) => { const c = document.querySelector(`#${id} canvas`); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v > 0); }),
      };
    });
    check(!l.inside.length && l.page, `${width}px everything is inside the date bar (outside: ${l.inside.join(', ') || 'nothing'})`);
    check(l.dateFits, `${width}px full date (with year) fits in its box`);
    check(l.touch >= 48 && l.bar < 200, `${width}px ruler and strip are high enough for a finger, the bar stays low (${l.touch}, ${l.bar} px)`);
    check(l.drawn, `${width}px ruler and strip are drawn`);
    await page.close();
  }
}

if (wanted('controls')) {
  const page = await open('#500/20,40,1.6', { width: 390, height: 800 });
  // The arrows go to the change after and before.
  const [a, b] = states.changes.filter((y) => y > 500);
  for (const [id, want] of [['next', a], ['next', b], ['prev', a]]) {
    await page.click(`#${id}`);
    check((await date(page)) === `AD ${want}`, `${id === 'next' ? '›' : '‹'} goes to the change in ${want} (${await date(page)})`);
  }
  check(await atRest(page), 'after a step the full map takes over from the quick one');
  await page.waitForFunction(() => !document.getElementById('toast').hidden, null, { timeout: 10000 }).catch(() => {});
  // The ruler: 7 px a year here; pulled to the left, time goes on. A finger that stands still first does not flick.
  await page.evaluate(() => window.hg.setDate('600'));
  await page.waitForTimeout(500);
  const r = await page.locator('#ruler').boundingBox();
  const mid = r.x + r.width / 2;
  await page.mouse.move(mid, r.y + 20);
  await page.mouse.down();
  await page.mouse.move(mid - 35, r.y + 20);
  await page.mouse.move(mid - 70, r.y + 20);
  await page.waitForTimeout(200);
  const pulled = await date(page);
  check(await page.evaluate(() => document.getElementById('toast').hidden), 'what the last step changed is no longer announced while the date moves');
  await page.mouse.up();
  check(pulled === 'AD 610' && (await date(page)) === 'AD 610', `pulling the ruler 70 px goes 10 years on (${pulled})`);
  check(await atRest(page), 'once the ruler is let go the full map is back');
  // A tap near a mark goes to that change; the arrow keys go year by year.
  await page.waitForTimeout(600);
  await page.mouse.click(mid + (612 - 610) * 7 + 3, r.y + 20);
  check((await date(page)) === 'AD 612', `a tap beside a mark goes to that change (${await date(page)})`);
  await page.focus('#ruler');
  await page.keyboard.press('ArrowRight');
  check((await date(page)) === 'AD 613', `arrow key on the ruler: a year on (${await date(page)})`);
  check((await page.getAttribute('#ruler', 'aria-valuetext')) === 'AD 613', 'the ruler tells a screen reader the date');
  // The strip reaches from one end of history to the other.
  const s = await page.locator('#strip').boundingBox();
  await page.mouse.move(s.x + 40, s.y + 10);
  await page.mouse.down();
  await page.mouse.move(s.x - 5, s.y + 10); // past its end
  await page.mouse.up();
  check((await date(page)) === '300,000 BC', `the strip starts at 300,000 BC (${await date(page)})`);
  await page.mouse.click(s.x + s.width - 1, s.y + 10);
  check((await date(page)).endsWith(String(new Date().getFullYear())), `the strip ends today (${await date(page)})`);
  // Play goes from change to change; a tap on the map stops it and opens the country.
  await page.evaluate(() => window.hg.setDate('1700'));
  await atRest(page);
  await page.click('#speed');
  check((await page.textContent('#speed')) === '2×', `the speed button says the speed (${await page.textContent('#speed')})`);
  await page.click('#play');
  const played = new Set();
  for (let i = 0; i < 40 && played.size < 3; i++) {
    played.add(await date(page));
    await page.waitForTimeout(250);
  }
  check([...played].filter((y) => y !== '1700').every((y) => states.changes.includes(Number(y))) && played.size >= 3, `Play goes from change to change (${[...played].join(', ')})`);
  const at = await page.evaluate(() => { const { x, y } = window.hg.globe.map.project([2.5, 47]); return { x, y }; });
  await page.mouse.click(at.x, at.y);
  await page.waitForFunction(() => /France/.test(document.querySelector('#panel h2')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
  check(/France/.test(await page.evaluate(() => document.querySelector('#panel h2')?.textContent ?? '')), 'a tap while playing opens the country');
  check((await page.textContent('#play')) === '▶', 'and stops Play');
  await page.close();
}

if (wanted('drag')) {
  const page = await open('#1914-07-28/20,40,1.6', { width: 390, height: 800 });
  const ready = await page.waitForFunction(() => { const f = [...window.hg.globe.meshes.files.values()]; return f.length === 16 && f.every((x) => x.ready); }, null, { timeout: 90000 }).then(() => true, () => false);
  check(ready, 'all border files get ready in the background');
  for (const [name, from, to] of [['Early', 0, 0.13], ['Ancient', 0.13, 0.4], ['Medieval', 0.4, 0.6], ['1500 to 1800', 0.6, 0.75], ['1800 to 1945', 0.75, 0.92], ['1945 to now', 0.92, 1]]) {
    // Without a graphics card a frame can take a second, so this counts frames, not time: each movement of the finger has
    // its own map in the next frame.
    const d = await page.evaluate(async ([from, to]) => {
      const el = document.getElementById('strip'), box = el.getBoundingClientRect(), { quick, map } = window.hg.globe;
      el.setPointerCapture = () => {};
      const point = (type, f) => el.dispatchEvent(new PointerEvent(type, { clientX: box.left + f * box.width, clientY: box.top + 10, pointerId: 1, bubbles: true }));
      const number = (p) => { const now = p.iso ?? p.at; return now === undefined ? 0 : typeof now === 'number' ? now : Number(now.replaceAll('-', '')); };
      const out = [];
      point('pointerdown', from);
      for (let i = 1; i <= 5; i++) {
        const frame = new Promise((done) => map.once('render', done));
        point('pointermove', from + ((to - from) * i) / 5);
        const want = number(window.hg.pick());
        await frame;
        out.push({ date: document.getElementById('date-input').value, drawn: quick.on && quick.shown.now === want });
      }
      point('pointerup', to);
      return out;
    }, [from, to]);
    check(new Set(d.map((x) => x.date)).size === 5 && d.every((x) => x.drawn), `${name}: the map keeps up with a drag (${d.map((x) => `${x.date}${x.drawn ? '' : ' not drawn'}`).join(', ')})`);
    check(await atRest(page), `${name}: the full map is back after the drag`);
  }
  await page.close();
}
console.log(errors.length ? errors : 'no page errors');
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
