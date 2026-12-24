// Draws today's borders beside Cliopatria's for a date and an area, in the app's inks, and measures blank land.
// Usage: node pipeline/probes/compare-borders.mjs <cliopatria.geojson> <outdir> [coverage [year...]]   (Node 24)
// Views are listed below. "coverage" prints, per year, the share of land each dataset leaves blank instead.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import mapshaper from 'mapshaper';
import { launch } from '../../tests/browser.mjs';
import { assignInks, touchingKeys } from '../../src/palette.ts';

const [, , file, out, mode, ...years] = process.argv;
const read = (p) => JSON.parse(readFileSync(new URL(`../../public/data/borders/${p}`, import.meta.url), 'utf8'));
const clio = JSON.parse(readFileSync(file, 'utf8')).features.filter((f) => f.geometry);
const man = read('index.json');
const cshapes = read('b/cshapes.json');
const land = feature(read('c/ne.json'), read('c/ne.json').objects.borders).features;

/** Today's borders on a day: a snapshot before 1886, else CShapes. */
function today(iso) {
  const y = Number(iso.slice(0, 4));
  if (y >= 1886) {
    const all = feature(cshapes, cshapes.objects.borders).features;
    const keyOf = (p) => String(p.owner ?? p.gwcode);
    const inks = assignInks(all.map((f) => keyOf(f.properties)), touchingKeys(cshapes, keyOf));
    return all.filter(({ properties: p }) => p.start <= iso && iso <= p.end).map((f) => {
      const p = f.properties;
      return { g: f.geometry, name: p.n2 && p.f2 <= iso ? p.n2 : p.n1 && p.f1 <= iso ? p.n1 : p.n0, key: keyOf(p), ink: inks.get(keyOf(p)) };
    });
  }
  const topo = read(man.tierA.filter((s) => s.year <= y).at(-1).file);
  const keyOf = (p) => String(p.SUBJECTO || p.NAME);
  const fs = feature(topo, topo.objects.borders).features;
  const inks = assignInks(fs.map((f) => keyOf(f.properties)), touchingKeys(topo, keyOf));
  return fs.map((f) => ({ g: f.geometry, name: f.properties.NAME, key: keyOf(f.properties), ink: inks.get(keyOf(f.properties)) }));
}

/** Cliopatria in a year. Names in brackets are an empire's total, drawn again as its parts: skipped, or every colony counts twice. */
async function cliopatria(y) {
  const fs = clio.filter(({ properties: p }) => p.FromYear <= y && p.ToYear >= y && !p.Name.startsWith('('));
  const keyOf = (p) => (p.MemberOf || p.Name).split(';')[0].replace(/[()]/g, '');
  const res = await mapshaper.applyCommands('-i borders.json -clean -o out.json format=topojson quantization=100000', { 'borders.json': { type: 'FeatureCollection', features: fs } });
  const topo = JSON.parse(res['out.json']);
  const inks = assignInks(fs.map((f) => keyOf(f.properties)), touchingKeys(topo, keyOf));
  return fs.map((f) => ({ g: f.geometry, name: f.properties.Name, key: keyOf(f.properties), ink: inks.get(keyOf(f.properties)) }));
}

/** Both before 1886: Cliopatria's states, and under them the snapshot's shapes that no state covers by more than 30%. */
async function combined(iso) {
  const c = await cliopatria(Number(iso.slice(0, 4))), a = today(iso);
  const covered = await page.evaluate(({ a, c }) => {
    const W = 720, H = 300, x = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    const draw = (g) => {
      for (const p of !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) {
        x.beginPath();
        for (const r of p) { r.forEach(([e, n], i) => x[i ? 'lineTo' : 'moveTo']((e + 180) * 2, (90 - n) * 2)); x.closePath(); }
        x.fill('evenodd');
      }
      return x.getImageData(0, 0, W, H).data;
    };
    let top; for (const g of c) top = draw(g);
    return a.map((g) => {
      x.clearRect(0, 0, W, H);
      const d = draw(g); let all = 0, hit = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 100) { all++; if (top[i] > 100) hit++; }
      return all ? hit / all : 1;
    });
  }, { a: a.map((f) => f.g), c: c.map((f) => f.g) });
  return [...a.filter((_, i) => covered[i] <= .3).map((f) => ({ ...f, soft: true })), ...c];
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 });

if (mode === 'coverage') {
  const rows = [];
  // One pixel per half degree, weighted by the cosine of the latitude; Antarctica left out.
  await page.evaluate((land) => { window.land = land; }, land.map((f) => f.geometry));
  const share = (shapes) => page.evaluate((shapes) => {
    const draw = (gs) => {
      const c = new OffscreenCanvas(720, 300), x = c.getContext('2d', { willReadFrequently: true });
      for (const g of gs) for (const p of !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) {
        x.beginPath();
        for (const r of p) { r.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + 180) * 2, (90 - b) * 2)); x.closePath(); }
        x.fill('evenodd');
      }
      return x.getImageData(0, 0, 720, 300).data;
    };
    const l = (window.landPx ??= draw(window.land)), s = draw(shapes);
    let all = 0, blank = 0;
    for (let i = 0; i < 720 * 300; i++) if (l[i * 4 + 3] > 127) {
      const w = Math.cos((90 - Math.floor(i / 720) / 2) * Math.PI / 180);
      all += w; if (s[i * 4 + 3] < 64) blank += w;
    }
    return Math.round(1000 * blank / all) / 10;
  }, shapes);
  for (const y of years.length ? years.map(Number) : [100, 800, 1200, 1500, 1700, 1800, 1850, 1880, 1900, 1914, 1945, 1990, 2019]) {
    const a = today(`${String(y).padStart(4, '0')}-07-01`);
    const c = clio.filter(({ properties: p }) => p.FromYear <= y && p.ToYear >= y && !p.Name.startsWith('('));
    rows.push({ year: y, 'blank now %': await share(a.map((f) => f.g)), 'blank Cliopatria %': await share(c.map((f) => f.geometry)), 'shapes now': a.length, 'shapes Cliopatria': c.length });
  }
  console.table(rows);
  await browser.close();
  process.exit();
}

const WORLD = [-170, -56, 180, 78], OLD = [-18, -12, 145, 66], EUROPE = [-11, 35, 42, 62], AFRICA = [-20, -36, 60, 38];
const VIEWS = [
  ['0750-07-01', OLD], ['1250-07-01', OLD], ['1650-07-01', WORLD], ['1860-07-01', WORLD],
  ['1914-07-28', WORLD], ['1914-07-28', AFRICA], ['1945-06-01', EUROPE],
];
const AREA = new Map([[WORLD, 'world'], [OLD, 'old-world'], [EUROPE, 'europe'], [AFRICA, 'africa']]);
for (const [iso, box] of VIEWS) {
  const y = Number(iso.slice(0, 4));
  const sides = [['now', today(iso)], ['cliopatria', await cliopatria(y)]];
  if (y < 1886) sides.push(['combined', await combined(iso)]);
  for (const [side, shapes] of sides) {
    const size = await page.evaluate(draw, { shapes, land: land.map((f) => f.geometry), box });
    await page.setViewportSize(size);
    await page.locator('canvas').screenshot({ path: `${out}/${y}-${AREA.get(box)}-${side}.png` });
    console.log(y, AREA.get(box), side, shapes.length);
  }
}
await browser.close();

/** Runs in the page: a flat map of the area (x squeezed by the middle latitude), with names where they fit. */
function draw({ shapes, land, box }) {
  const [w, s, e, n] = box, k = Math.cos((Math.max(-30, s) + Math.min(60, n)) / 2 * Math.PI / 180);
  const W = 1000, z = W / ((e - w) * k), H = Math.round((n - s) * z);
  document.body.style.margin = '0';
  document.body.innerHTML = `<canvas width="${W}" height="${H}" style="display:block"></canvas>`;
  const x = document.querySelector('canvas').getContext('2d');
  const px = ([a, b]) => [(a - w) * k * z, (n - b) * z];
  const polys = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
  const trace = (p) => { x.beginPath(); for (const r of p) { r.forEach((c, i) => x[i ? 'lineTo' : 'moveTo'](...px(c))); x.closePath(); } };
  x.fillStyle = '#16232f'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#4a4f55';
  for (const g of land) for (const p of polys(g)) { trace(p); x.fill('evenodd'); }
  x.lineWidth = 1; x.lineJoin = 'round';
  for (const f of shapes) for (const p of polys(f.g)) { trace(p); x.fillStyle = f.ink; x.globalAlpha = f.soft ? .45 : 1; x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = f.soft ? 'rgba(12,16,20,.3)' : 'rgba(12,16,20,.75)'; x.stroke(); }
  // Each name goes on its largest piece in view, at the widest free row; bigger pieces first, none over another.
  const labels = [];
  for (const f of shapes) {
    let best = null;
    for (const p of polys(f.g)) {
      const r = p[0].map(px), xs = r.map((c) => c[0]), ys = r.map((c) => c[1]);
      const x0 = Math.max(0, Math.min(...xs)), x1 = Math.min(W, Math.max(...xs)), y0 = Math.max(0, Math.min(...ys)), y1 = Math.min(H, Math.max(...ys));
      if (x1 <= x0 || y1 <= y0) continue;
      for (let i = 1; i < 12; i++) {
        const cy = y0 + (y1 - y0) * i / 12, hits = [];
        r.forEach((a, j) => { const b = r[(j + 1) % r.length]; if ((a[1] > cy) !== (b[1] > cy)) hits.push(a[0] + (cy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
        hits.sort((a, b) => a - b);
        for (let j = 0; j + 1 < hits.length; j += 2) {
          const l = Math.max(0, hits[j]), m = Math.min(W, hits[j + 1]), score = (m - l) * Math.min(1, Math.min(cy - y0, y1 - cy) / 14);
          if (!best || score > best.score) best = { score, wide: m - l, cx: (l + m) / 2, cy };
        }
      }
    }
    if (best) labels.push({ ...best, name: f.name });
  }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 5;
  const taken = [];
  for (const l of labels.sort((a, b) => b.wide - a.wide)) {
    const size = Math.max(20, Math.min(32, l.wide / l.name.length * 1.5));
    x.font = `500 ${size}px "Open Sans", sans-serif`;
    const tw = x.measureText(l.name).width;
    if (l.wide < tw * .72) continue;
    const cx = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, l.cx)), cy = Math.min(H - size, Math.max(size, l.cy));
    const b = [cx - tw / 2 - 3, cy - size / 2 - 2, cx + tw / 2 + 3, cy + size / 2 + 2];
    if (taken.some((t) => b[0] < t[2] && t[0] < b[2] && b[1] < t[3] && t[1] < b[3])) continue;
    taken.push(b);
    x.strokeStyle = 'rgba(12,16,20,.7)'; x.strokeText(l.name, cx, cy); x.fillStyle = '#f3eee4'; x.fillText(l.name, cx, cy);
  }
  return { width: W, height: H };
}
