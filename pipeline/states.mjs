// Borders before 1886: Cliopatria's states year by year, and under them the peoples and cultures of the nearest earlier
// historical-basemaps snapshot; where that is empty too, the peoples of older ones (up to BORROW years). Every shape gets the years it shows in (`s` to `e`, astronomical), worked
// out here, so the app only filters. Run after build.mjs, which leaves the simplified snapshots in raw/a/, and state-titles.mjs.
//
// Writes public/data/borders/s/*.json (one file per era), a/*.json (snapshots older than the first state), index.json,
// presence.json (when each name is on the map), states.json (articles) and old-names.json (what a snapshot's name in an
// old share link points to now).
import mapshaper from 'mapshaper';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { assignInks, touchingKeys } from '../src/palette.ts';
import { CELLS, WIDTH, rowOf, weight } from './raster.mjs';
import { calledIn, cellsOf, cut, deepest, drawnPeoples, giveBack, km2, overrides, peoples, placeOf, shapesOf, within, wrongIn } from './peoples.mjs';

const OUT = 'public/data';
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const write = (f, v) => writeFileSync(f, JSON.stringify(v));
const group = (list, keyOf) => {
  const m = new Map();
  for (const x of list) (m.get(keyOf(x)) ?? m.set(keyOf(x), []).get(keyOf(x))).push(x);
  return m;
};
/** First years of the files: each covers the years up to the next, at about a megabyte or less. */
const ERAS = [-3399, -999, 1, 500, 800, 1000, 1200, 1400, 1550, 1700, 1800, 1850];
const LAST = 1885;
/** A snapshot's state shows while Cliopatria's states cover at most this share of it. A people shows while any of its land is free. */
const COVERED = 0.3;
/** How many years a people on an old map may stand in where newer maps show nobody. `reach` in the overrides goes further by name. */
const BORROW = 400;
/** The least free land, in grid cells away from its edge (some 600 km² each), for a covered people and for a borrowed one. */
const ROOM = 4, ROOM_OLD = 12;

const manifest = json(`${OUT}/borders/index.json`);
const slices = json('pipeline/raw/a/index.json');
const articles = json(`${OUT}/entities.json`);
const titles = json('pipeline/raw/cliopatria/titles.json');

// ---------- States ----------
// Cliopatria counts 1 BC as -1. Its few year-0 ends mean 1 BC too.
const year = (y) => (y < 0 ? y + 1 : y);
// A name in brackets is an empire's total, drawn again over its parts: left out, but kept as what the parts belong to.
const memberOf = (p) => p.MemberOf.split(';').map((m) => m.replace(/^\(|\)$/g, '').trim()).filter((m) => m && m !== p.Name);
const states = json('pipeline/raw/cliopatria/cliopatria.geojson').features
  .filter(({ properties: p }) => !p.Name.startsWith('(') && p.FromYear <= LAST)
  .map(({ geometry, properties: p }) => {
    const of = memberOf(p);
    const [title, qid] = titles[p.Wikipedia] ?? [null, null];
    return {
      geometry, title, qid, key: p.MemberOf ? p.MemberOf.split(';')[0].replace(/^\(|\)$/g, '') : p.Name,
      n: p.Name, s: year(p.FromYear), e: Math.min(LAST, year(p.ToYear)), of,
    };
  });
await giveBack(states);
for (const x of states) x.cells = cellsOf(x.geometry);
const FIRST_STATE = Math.min(...states.map((x) => x.s));
/** From here on every year has its own map; before it a snapshot stands alone. */
const FIRST = -9999;
const byName = group(states, (x) => x.n), byTitle = group(states, (x) => x.title);
for (const [name, theirs] of Object.entries(overrides.same)) if (!byName.has(theirs)) throw new Error(`state-overrides.json: no state "${theirs}" for "${name}"`);
/** The states a snapshot's name stands for: the one in the overrides, else the same name or the same Wikipedia article. */
const sameAs = (name) => byName.get(overrides.same[name]) ?? [...new Set([...(byName.get(name) ?? []), ...(articles[name] ? byTitle.get(articles[name].title) ?? [] : [])])];

// ---------- Peoples: which snapshot shapes show in which years ----------
const reachOf = (name) => overrides.reach[name] ?? BORROW;
const edges = [overrides.drop, overrides.rename].flatMap((o) => Object.values(o).flatMap((v) => (Array.isArray(v[0]) ? v : [v])))
  .concat(overrides.places.flatMap((r) => [r.drop, r.years].filter(Boolean)))
  .flatMap(([a, b]) => [a, b === null ? null : b + 1]).filter((y) => y !== null);
const earlier = Object.entries(overrides.early);
const drawn = (await drawnPeoples()).sort((a, b) => a.order - b.order).map((x) => ({ ...x, year: x.from, drawn: true, cells: cellsOf(x.geometry) }));
const reaches = [BORROW, ...Object.values(overrides.reach)];
const changes = [...new Set([FIRST, ...states.flatMap((x) => [x.s, x.e + 1]), ...slices.flatMap((x) => [x.year, ...reaches.map((r) => x.year + r + 1)]), ...edges, ...earlier.map(([, e]) => e.from), ...drawn.flatMap((x) => [x.from, x.to + 1])])]
  .filter((y) => y >= FIRST && y <= LAST).sort((a, b) => a - b);
const loaded = new Map();
const shapesIn = (slice) => loaded.get(slice) ?? loaded.set(slice, shapesOf(slice.file).map((x, i) => {
  const cells = cellsOf(x.geometry);
  let all = 0;
  for (const c of cells) all += weight[rowOf(c)];
  return { ...x, id: `${slice.year}/${i}`, year: slice.year, cells, all, known: sameAs(x.name) };
})).get(slice);
const people = [], oldNames = {}, owner = new Int32Array(CELLS), taken = new Int32Array(CELLS), inShape = new Uint8Array(CELLS);
const last = new Map(); // shape -> its latest run
/** The cells of a shape with neither a state nor one of the first `under` peoples placed on them; and how many of those are not at an edge. */
function freeOf(x, under) {
  const free = x.cells.filter((c) => owner[c] < 0 && !(taken[c] && taken[c] <= under));
  for (const c of free) inShape[c] = 1;
  let core = 0;
  for (const c of free) if (inShape[c - 1] && inShape[c + 1] && inShape[c - WIDTH] && inShape[c + WIDTH]) core += weight[rowOf(c)];
  for (const c of free) inShape[c] = 0;
  return { free, core };
}
/** The places of a run's name: one cell deep in its free land for as long as it stays there. */
function placeName(run, y, free) {
  const now = run.names.at(-1);
  if (now?.size === free.length && now.sum === free.reduce((a, c) => a + c, 0)) return;
  const best = deepest(free).deep;
  const size = free.length, sum = free.reduce((a, c) => a + c, 0);
  if (now) {
    for (const c of free) inShape[c] = 1;
    const both = now.free.filter((c) => inShape[c]);
    for (const c of free) inShape[c] = 0;
    const d = both.length ? deepest(both) : { deep: 0 };
    if (d.deep >= 0.6 * Math.max(best, now.best)) return void Object.assign(now, { free: both, cell: d.cell, size, sum, best: Math.max(best, now.best) });
  }
  run.names.push({ from: y, free, cell: deepest(free).cell, size, sum, best });
}
for (const [i, y] of changes.entries()) {
  const until = (changes[i + 1] ?? LAST + 1) - 1;
  const slice = slices.filter((x) => x.year <= y).at(-1), shapes = shapesIn(slice);
  owner.fill(-1);
  const alive = states.filter((x) => x.s <= y && x.e >= y);
  alive.forEach((x, k) => { for (const c of x.cells) owner[c] = k; });
  const aliveNames = new Set(alive.map((x) => x.n)), shown = new Set(), hidden = [];
  taken.fill(0);
  const placed = [];
  const place = (x) => { placed.push(x); for (const c of x.cells) taken[c] ||= placed.length; };
  const show = (x, n, of, free, old, over = []) => {
    const cutBy = over.map((o) => o.id).join(), was = last.get(x);
    let run = was;
    if (!(was?.e === y - 1 && was.n === n && was.of[0] === of && was.old === old && was.cutBy === cutBy)) {
      run = { x, geometry: x.geometry, n, s: y, of: of ? [of] : [], key: of ?? n, snap: x.year, old, over, cutBy, names: [], covered: false };
      last.set(x, run);
      people.push(run);
    }
    run.e = until;
    if (free.length < x.cells.length * 0.98) run.covered = true;
    placeName(run, y, free);
  };
  // The other shapes that cut this one, by the cells they have in common.
  const cutters = (x) => {
    const by = new Map();
    for (const c of x.cells) if (taken[c]) by.set(taken[c], (by.get(taken[c]) ?? 0) + 1);
    return [...by].filter(([, cells]) => cells > 2).map(([k]) => placed[k - 1]).sort((a, b) => (a.id < b.id ? -1 : 1));
  };
  // Peoples known to have been there before the first map that has them.
  for (const [name, { map, from }] of earlier) if (y >= from && y < map)
    for (const x of shapesIn(slices.find((s) => s.year === map)).filter((x) => x.name === name)) {
      const { free, core } = freeOf(x, Infinity);
      if (core >= ROOM) show(x, calledIn(x, y), undefined, free, true), place(x);
    }
  for (const x of drawn) if (x.over && y >= x.from && y <= x.to) {
    const { free, core } = freeOf(x, Infinity);
    if (core >= ROOM) show(x, x.name, undefined, free, true, cutters(x)), place(x);
  }
  const first = [...placed];
  for (const x of shapes) {
    const over = new Map();
    let covered = 0;
    for (const c of x.cells) {
      if (owner[c] < 0) continue;
      const w = weight[rowOf(c)];
      covered += w;
      over.set(owner[c], (over.get(owner[c]) ?? 0) + w);
    }
    const { name } = x;
    // Cliopatria's own dates win for a state it has: the snapshot's copy only stands in for the time before.
    const gone = x.known.length && !overrides.keep.includes(name) && y >= Math.min(...x.known.map((k) => k.s));
    const { free, core } = freeOf(x, first.length);
    const room = (covered / x.all <= COVERED && free.length > 0) || (peoples.has(name) && core >= ROOM);
    if (!room || gone || wrongIn(x, y)) {
      hidden.push({ name, over, all: x.all, known: x.known });
      // Hidden by states, it still says who lived there: nobody older shows at its edges.
      if (!gone && !wrongIn(x, y) && peoples.has(name)) place(x);
      continue;
    }
    const n = calledIn(x, y);
    // "Part of X" only while X is not known to be gone.
    const master = x.subject && x.subject !== name && !overrides.noSubject.includes(name) ? x.subject : undefined;
    const masterStates = master ? sameAs(master) : [];
    show(x, n, master && (!masterStates.length || masterStates.some((k) => k.s <= y && k.e >= y)) ? master : undefined, free, false, cutters(x).filter((o) => first.includes(o)));
    place(x);
    shown.add(name);
    if (n !== name) (oldNames[name] ??= []).push([y, n]);
  }
  // Peoples of older maps in what is still empty, the newest first; of one map the smaller ones first, as the others give way.
  for (const old of slices.filter((s) => s.year < slice.year && s.year >= y - Math.max(...reaches)).reverse()) {
    for (const x of shapesIn(old).filter((x) => peoples.has(x.name) && y - old.year <= reachOf(x.name)).sort((a, b) => a.all - b.all)) {
      if ((x.known.length && !(x.name in overrides.reach)) || wrongIn(x, y) || aliveNames.has(calledIn(x, y))) continue;
      const { free, core } = freeOf(x, Infinity);
      if (core < ROOM_OLD) continue;
      show(x, calledIn(x, y), undefined, free, true, cutters(x));
      place(x);
    }
  }
  // What is still empty: peoples drawn by hand.
  for (const x of drawn) {
    if (x.over || y < x.from || y > x.to || aliveNames.has(x.name)) continue;
    const { free, core } = freeOf(x, Infinity);
    if (core < ROOM) continue;
    show(x, x.name, undefined, free, true, cutters(x));
    place(x);
  }
  // Where a snapshot name that is no longer drawn has gone: its own state, else the state that covers most of it.
  for (const [name, parts] of group(hidden, (x) => x.name)) {
    if (shown.has(name) || aliveNames.has(name)) continue;
    const own = parts[0].known.find((k) => k.s <= y && k.e >= y);
    const over = new Map();
    let all = 0;
    for (const p of parts) { all += p.all; for (const [k, w] of p.over) over.set(k, (over.get(k) ?? 0) + w); }
    const [k, w] = [...over].sort((a, b) => b[1] - a[1])[0] ?? [];
    // The state it led to before keeps it while it still holds a fair part (France during the Hundred Years' War).
    const list = (oldNames[name] ??= []), before = list.at(-1)?.[1];
    const stays = [...over].some(([i, v]) => alive[i].n === before && v / all > COVERED / 2);
    list.push([y, own?.n ?? (stays ? before : w / all > COVERED / 2 ? alive[k].n : null)]);
  }
}
{
  // Borrowed shapes give way to those of newer maps.
  const cuts = new Map(), jobs = people.filter((r) => r.over.length);
  for (const r of jobs) {
    const id = `${r.x.id}|${r.cutBy}`;
    if (!cuts.has(id)) cuts.set(id, await cut(r.geometry, r.over.map((o) => o.geometry)));
    r.geometry = cuts.get(id);
  }
  const gone = people.filter((r) => !r.geometry).length;
  people.splice(0, people.length, ...people.filter((r) => r.geometry));
  console.log(`${cuts.size} cuts for ${jobs.length} borrowed shapes, ${gone} left without land`);
}

// ---------- One file per era ----------
/** Label points (the inner point of the largest part) and areas in km², in the order of the features. */
async function measure(list) {
  const fc = { type: 'FeatureCollection', features: list.map((x, i) => ({ type: 'Feature', geometry: x.geometry, properties: { i } })) };
  const out = await mapshaper.applyCommands('-i in.json -each "a=this.area" -points inner -o out.json format=geojson', { 'in.json': fc });
  for (const { geometry, properties: p } of JSON.parse(out['out.json']).features) {
    // A sliver has no inner point: any corner will do.
    const [x, y] = geometry?.coordinates ?? list[p.i].geometry.coordinates.flat(Infinity);
    Object.assign(list[p.i], { a: Math.round(p.a / 1e6), at: [x, y].map((c) => Math.round(c * 100) / 100) });
  }
}
const all = [...people, ...states]; // states last: drawn over the peoples
await measure(all);
// The name of a people that states or newer maps partly cover stands in what is free of it: [from year, x, y, km²], ...
for (const r of people) if (r.covered) {
  r.at = r.names.map((t) => [t.from, ...placeOf(t.cell).map((c) => Math.round(c * 100) / 100), km2(t.free)]);
  r.a = Math.max(...r.at.map((t) => t[3]));
}
// A borrowed people is not named again close to where a newer map, or a larger piece, has its name already.
{
  const placesOf = (r) => (Array.isArray(r.at[0]) ? r.at.map((t, i) => ({ from: t[0], to: (r.at[i + 1]?.[0] ?? r.e + 1) - 1, x: t[1], y: t[2], a: t[3], t })) : [{ from: r.s, to: r.e, x: r.at[0], y: r.at[1], a: r.a }]);
  const near = (p, q) => Math.hypot((p.x - q.x) * Math.cos((p.y * Math.PI) / 180), p.y - q.y) < 14;
  for (const same of group(people, (r) => r.n).values()) {
    const kept = [];
    for (const r of same.sort((a, b) => a.old - b.old || b.a - a.a)) {
      const mine = placesOf(r), fine = mine.filter((p) => !r.old || !kept.some((q) => near(p, q) && Math.min(p.to, q.to) - Math.max(p.from, q.from) >= (p.to - p.from) / 2));
      kept.push(...fine);
      // A gap in the list: the name rests until the next entry (no place given).
      if (fine.length < mine.length) r.at = mine.map((p) => (fine.includes(p) ? [p.from, p.x, p.y, p.a] : [p.from]));
    }
  }
}
for (const dir of ['a', 's']) rmSync(`${OUT}/borders/${dir}`, { recursive: true, force: true }), mkdirSync(`${OUT}/borders/${dir}`);
const files = [];
const starts = [FIRST, ...ERAS];
const topos = [];
for (const [i, from] of starts.entries()) {
  const to = (starts[i + 1] ?? LAST + 1) - 1;
  const list = all.filter((x) => x.s <= to && x.e >= from);
  const fc = {
    type: 'FeatureCollection',
    features: list.map((x) => ({
      type: 'Feature', geometry: x.geometry,
      properties: { n: x.n, s: x.s, e: x.e, a: x.a, at: x.at, key: x.key, ...(x.of.length && { of: x.of.join(', ') }), ...(x.snap !== undefined && { snap: x.snap }), ...(x.old && { old: 1 }), ...(x.x?.drawn && { drawn: 1 }) },
    })),
  };
  const out = await mapshaper.applyCommands('-i borders.json -o out.json format=topojson quantization=25000', { 'borders.json': fc });
  const file = `s/${from < 1 ? `bc${1 - from}` : from}.json`;
  topos.push({ file, topo: JSON.parse(String(out['out.json']).replace(/�/g, '')) });
  files.push({ from, to, file });
}
// One ink per name for all of history, so nobody changes colour between two files. `c` is its index in the app's list.
const inkOf = {};
{
  const touching = new Map(), keys = new Set();
  const keyOf = (p) => p.key;
  for (const { topo } of topos) {
    for (const g of topo.objects.borders.geometries) keys.add(g.properties.key);
    const dated = { ...topo, objects: { borders: { geometries: topo.objects.borders.geometries.map((g) => ({ ...g, properties: { ...g.properties, start: g.properties.s, end: g.properties.e } })) } } };
    for (const [k, near] of touchingKeys(dated, keyOf)) for (const n of near) (touching.get(k) ?? touching.set(k, new Set()).get(k)).add(n);
  }
  const inks = assignInks(keys, touching);
  let clash = 0, pairs = 0;
  for (const [k, near] of touching) for (const n of near) if (k < n) { pairs++; if (inks.get(k) === inks.get(n)) clash++; }
  console.log(`inks: ${keys.size} names, ${clash} of ${pairs} neighbouring pairs share one`);
  const { INKS } = await import('../src/palette.ts');
  for (const [k, ink] of inks) inkOf[k] = INKS.indexOf(ink);
}
let bytes = 0;
for (const { file, topo } of topos) {
  for (const g of topo.objects.borders.geometries) { g.properties.c = inkOf[g.properties.key]; delete g.properties.key; }
  const s = JSON.stringify(topo);
  bytes += s.length;
  writeFileSync(`${OUT}/borders/${file}`, s);
  console.log(file, Math.round(s.length / 1024), 'KB,', topo.objects.borders.geometries.length, 'shapes');
}

// ---------- The rest ----------
// Snapshots older than that still show on their own.
const early = slices.filter((x) => x.year < FIRST);
for (const x of early) {
  const shapes = shapesOf(x.file).filter((f) => !wrongIn(f, x.year)).map((f) => ({ ...f, n: calledIn(f, x.year) }));
  await measure(shapes);
  const largest = [...group(shapes, (f) => f.n).values()].map((same) => same.reduce((a, b) => (b.a > a.a ? b : a)));
  const collection = (features) => ({ type: 'FeatureCollection', features });
  const out = await mapshaper.applyCommands('-i borders.json labels.json combine-files -o out.json format=topojson quantization=1e5 target=*', {
    'borders.json': collection(shapes.map((f) => ({ type: 'Feature', geometry: f.geometry, properties: { NAME: f.n, SUBJECTO: f.subject, BORDERPRECISION: f.precision } }))),
    'labels.json': collection(largest.map((f) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: f.at }, properties: { NAME: f.n, area: f.a } }))),
  });
  writeFileSync(`${OUT}/borders/a/${x.file}`, String(out['out.json']));
  x.names = new Set(shapes.map((f) => f.n));
}
manifest.tierA = early.map((x) => ({ year: x.year, file: `a/${x.file}` }));
manifest.states = {
  from: FIRST, first: FIRST_STATE, files,
  // Every year in which something on the map changes (the marks on the date bar), and the snapshots the peoples come from.
  changes: [...new Set(all.flatMap((x) => [x.s, x.e + 1]))].filter((y) => y > FIRST && y <= LAST).sort((a, b) => a - b),
  snapshots: slices.filter((x, i) => (slices[i + 1]?.year ?? LAST + 1) > FIRST).map((x) => x.year),
};
writeFileSync(`${OUT}/borders/index.json`, JSON.stringify(manifest));

// presence: name -> [years its shape on the map changes, last year]. State runs and people runs of one name are joined.
const presence = {};
for (const x of early) for (const n of x.names) (presence[n] ??= { y: new Set(), e: -Infinity }).y.add(x.year);
for (const x of [...all].sort((a, b) => a.s - b.s)) {
  const o = (presence[x.n] ??= { y: new Set(), e: -Infinity });
  // A people's shape stays the same for a whole snapshot: only the year it (re)appears counts.
  if (x.snap === undefined || o.e < x.s - 1) o.y.add(x.s);
  o.e = Math.max(o.e, x.e);
  if (x.snap === undefined) o.state = 1;
}
write(`${OUT}/presence.json`, Object.fromEntries(Object.entries(presence).map(([n, o]) => [n, [[...o.y].sort((a, b) => a - b), Number.isFinite(o.e) ? o.e : null, ...(o.state ? [1] : [])]])));

// states: name -> [[from year, Wikipedia title, Wikidata id], ...], without those whose link leads nowhere
const about = {};
for (const x of [...states].sort((a, b) => a.s - b.s)) {
  if (!x.title) continue;
  const list = (about[x.n] ??= []);
  if (list.at(-1)?.[1] !== x.title) list.push([x.s, x.title, x.qid]);
}
write(`${OUT}/states.json`, about);

const short = {};
for (const [n, list] of Object.entries(oldNames)) short[n] = list.filter(([, to], i) => to !== list[i - 1]?.[1]);
write(`${OUT}/old-names.json`, short);

console.log(`${states.length} state shapes, ${people.length} people shapes, ${Math.round(bytes / 1024)} KB; ${manifest.states.changes.length} change years`);
