// The shapes of the old maps (historical-basemaps, simplified by build.mjs) with the fixes of state-overrides.json, and the
// tools states.mjs needs to fit them together: cutting one shape by others, and finding room for a name.
import mapshaper from 'mapshaper';
import { feature } from 'topojson-client';
import { readFileSync } from 'node:fs';
import { CELLS, WIDTH, cellsOf, rowOf, weight } from './raster.mjs';

const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const overrides = json('pipeline/state-overrides.json');
/** Names of peoples: the only shapes that may stand in for a later map that leaves their land empty. */
export const peoples = new Set(readFileSync('pipeline/peoples.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#')));
export const within = (y, [from, to]) => (from === null || y >= from) && (to === null || y <= to);
/** What a name on an old map is called in year `y`. */
export const nameIn = (name, y) => overrides.rename[name]?.find(([a, b]) => within(y, [a, b]))?.[2] ?? name;

const middle = (ring) => {
  let [w, s, e, n] = [180, 90, -180, -90];
  for (const [x, y] of ring) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return [(w + e) / 2, (s + n) / 2];
};
const inBox = ([x, y], [w, s, e, n]) => x >= w && x <= e && y >= s && y <= n;
/** Twice the area of a ring, in square degrees: 0 for one that simplifying left without any land. */
const spread = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => { const [a, b] = ring[(i || ring.length) - 1]; return sum + a * y - x * b; }, 0));

/**
 * The shapes of a map: { name, geometry, subject, rule? }. Parts without land are left out. The parts of a shape that one of
 * `places` in the overrides speaks about become a shape of their own, with that `rule`.
 */
export function shapesOf(file) {
  const topo = json(`pipeline/raw/a/${file}`), out = [];
  for (const { geometry, properties: p } of feature(topo, topo.objects.borders).features) {
    const name = p.NAME?.trim();
    if (!geometry || !name) continue;
    const parts = new Map(); // rule (or none) -> polygons
    for (const rings of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
      if (!(spread(rings[0]) > 1e-4)) continue;
      const rule = overrides.places.find((r) => r.names.includes(name) && inBox(middle(rings[0]), r.box));
      (parts.get(rule) ?? parts.set(rule, []).get(rule)).push(rings);
    }
    for (const [rule, polygons] of parts) out.push({ name, subject: p.SUBJECTO, precision: p.BORDERPRECISION, rule, geometry: { type: 'MultiPolygon', coordinates: polygons } });
  }
  return out;
}
/** Is the shape wrong in year `y` (its state gone, nobody there yet), and what is it called then? */
export const wrongIn = (x, y) => (x.name in overrides.drop && within(y, overrides.drop[x.name])) || (!!x.rule?.drop && within(y, x.rule.drop));
export const calledIn = (x, y) => (x.rule?.as && within(y, x.rule.years ?? [null, null]) ? x.rule.as : nameIn(x.name, y));

/** What is left of a shape's geometry after cutting out others. Crumbs go. */
export async function cut(geometry, others) {
  const f = (g) => ({ type: 'Feature', properties: {}, geometry: g });
  const out = await mapshaper.applyCommands('-i a.json -erase b.json remove-slivers -o out.json format=geojson', {
    'a.json': f(geometry), 'b.json': { type: 'FeatureCollection', features: others.map(f) },
  });
  const left = JSON.parse(out['out.json']);
  const polygons = (left.features ?? left.geometries ?? [left]).map((x) => x.geometry ?? x).filter((g) => g?.coordinates?.length)
    .flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []))
    .filter(([ring]) => spread(ring) * Math.cos((middle(ring)[1] * Math.PI) / 180) > 0.25); // some 1,500 km²
  return polygons.length ? { type: 'MultiPolygon', coordinates: polygons } : null;
}

const mapshape = async (cmd, inputs) => {
  const out = JSON.parse((await mapshaper.applyCommands(`${cmd} -o out.json format=geojson`, inputs))['out.json']);
  return (out.features ?? out.geometries ?? []).map((x) => x.geometry ?? x).filter((g) => g?.coordinates?.length);
};
/**
 * Gives land an army only passed through back to who held it (`raided` in the overrides). `list` are Cliopatria's shapes as
 * { n, s, e, geometry }; their geometries are changed in place.
 */
export async function giveBack(list) {
  const f = (g) => ({ type: 'Feature', properties: {}, geometry: g }), all = (gs) => ({ type: 'FeatureCollection', features: gs.map(f) });
  for (const { where, from, to, years: [s, e], as, box } of overrides.raided) {
    const one = (name) => {
      const found = list.filter((x) => x.n === name && x.s === s && x.e === e);
      if (found.length !== 1) throw new Error(`state-overrides.json, raided: ${found.length} shapes of ${name} for ${s} to ${e} (${where})`);
      return found[0];
    };
    const taker = one(from);
    for (const name of to) {
      const held = list.filter((x) => x.n === name && x.s <= as && x.e >= as).map((x) => x.geometry);
      const land = await mapshape(`-i a.json -clip bbox=${box} -clip b.json`, { 'a.json': all([taker.geometry]), 'b.json': all(held) });
      if (!land.length) throw new Error(`state-overrides.json, raided: ${name} has no land to get back (${where})`);
      const holder = one(name);
      [taker.geometry] = await mapshape('-i a.json -erase b.json remove-slivers', { 'a.json': all([taker.geometry]), 'b.json': all(land) });
      [holder.geometry] = await mapshape('-i a.json -dissolve2', { 'a.json': all([holder.geometry, ...land]) });
    }
  }
}

/** A rounded, uneven outline around a box: rough on purpose. The same box and name always give the same one. */
function outline([w, s, e, n], name) {
  const seed = [...name].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 997, 7), ring = [];
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * 2 * Math.PI, [c, d] = [Math.cos(t), Math.sin(t)];
    const r = (1.06 + 0.04 * Math.sin(3 * t + seed) + 0.03 * Math.sin(5 * t + 2 * seed)) / (Math.abs(c) ** 3 + Math.abs(d) ** 3) ** (1 / 3);
    ring.push([(w + e) / 2 + (r * c * (e - w)) / 2, (s + n) / 2 + (r * d * (n - s)) / 2]);
  }
  return [...ring, ring[0]];
}
/** The hand-drawn peoples (cultures.json), cut to today's land, as shapes like those of the old maps. */
export async function drawnPeoples() {
  const { peoples: list, empty } = json('pipeline/cultures.json');
  // Clipping shapes that overlap loses islands that lie whole inside two of them (mapshaper 0.7): so in batches that do not.
  const batches = [];
  const apart = (p, q) => p.box[2] + 6 < q.box[0] - 6 || q.box[2] + 6 < p.box[0] - 6 || p.box[3] + 4 < q.box[1] - 4 || q.box[3] + 4 < p.box[1] - 4;
  for (const [i, p] of list.entries()) {
    const free = batches.find((batch) => batch.every((k) => apart(p, list[k])));
    if (free) free.push(i);
    else batches.push([i]);
  }
  const land = (await mapshaper.applyCommands('-i land.json -dissolve2 -o land.json format=geojson', { 'land.json': readFileSync('pipeline/raw/ne_50m_admin0.geojson', 'utf8') }))['land.json'];
  const found = [];
  for (const batch of batches) {
    const out = await mapshaper.applyCommands('-i a.json -clip land.json -o out.json format=geojson', {
      'a.json': { type: 'FeatureCollection', features: batch.map((i) => ({ type: 'Feature', properties: { i }, geometry: { type: 'Polygon', coordinates: [outline(list[i].box, list[i].name)] } })) },
      'land.json': land,
    });
    found.push(...JSON.parse(out['out.json']).features);
  }
  return found.filter((f) => f.geometry)
    .map(({ geometry, properties: { i } }) => ({ geometry: { type: 'MultiPolygon', coordinates: (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
      .filter(([ring]) => !empty.some((e) => (e.until === null || list[i].from < e.until) && inBox(middle(ring), e.box))) }, properties: { i } }))
    .filter((f) => f.geometry.coordinates.length)
    .map(({ geometry, properties: { i } }) => ({ geometry, name: list[i].name, from: list[i].from, to: list[i].to, id: `drawn/${i}`, order: i, over: list[i].over }));
}

// ---------- Room for a name ----------
const depth = new Float32Array(CELLS);
/** The cell deepest inside a set of cells, and how deep it is (in rows of the grid). */
export function deepest(cells) {
  for (const c of cells) depth[c] = 1e6;
  const near = (c, around) => { for (const [d, k] of around) depth[c] = Math.min(depth[c], (depth[c + d] ?? 0) + k); };
  const steps = (c) => { const w = weight[rowOf(c)]; return [[-1, w], [-WIDTH, 1], [-WIDTH - 1, Math.hypot(w, 1)], [-WIDTH + 1, Math.hypot(w, 1)]]; };
  let best = cells[0];
  for (const c of cells) near(c, steps(c)); // `cells` run from north to south, west to east
  for (let i = cells.length - 1; i >= 0; i--) {
    const c = cells[i];
    near(c, steps(c).map(([d, k]) => [-d, k]));
    if (depth[c] > depth[best]) best = c;
  }
  const deep = depth[best] || 0;
  for (const c of cells) depth[c] = 0;
  return { cell: best, deep };
}
/** Grid cells to square kilometres, and a cell to the place of its centre. */
export const km2 = (cells) => { let a = 0; for (const c of cells) a += weight[rowOf(c)]; return Math.round(a * (111.32 * 360 / WIDTH) ** 2); };
export const placeOf = (cell) => [((cell % WIDTH) + 0.5) * (360 / WIDTH) - 180, 90 - (rowOf(cell) + 0.5) * (360 / WIDTH)];
export { cellsOf };
