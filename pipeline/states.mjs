// Borders before 1886: Cliopatria's states year by year, and in the land they leave empty the peoples and cultures of the
// nearest earlier historical-basemaps snapshot. Every shape gets the years it shows in (`s` to `e`, astronomical), worked
// out here, so the app only filters. Run after build.mjs, which leaves the simplified snapshots in raw/a/, and state-titles.mjs.
//
// Writes public/data/borders/s/*.json (one file per era), a/*.json (snapshots older than the first state), index.json,
// presence.json (when each name is on the map), states.json (articles) and old-names.json (what a snapshot's name in an
// old share link points to now).
import mapshaper from 'mapshaper';
import { feature } from 'topojson-client';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { assignInks, touchingKeys } from '../src/palette.ts';
import { CELLS, cellsOf, rowOf, weight } from './raster.mjs';

const OUT = 'public/data';
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const write = (f, v) => writeFileSync(f, JSON.stringify(v));
const group = (list, keyOf) => {
  const m = new Map();
  for (const x of list) (m.get(keyOf(x)) ?? m.set(keyOf(x), []).get(keyOf(x))).push(x);
  return m;
};
/** First years of the files: each covers the years up to the next, at about a megabyte or less. */
const ERAS = [-999, 1, 500, 800, 1000, 1200, 1400, 1550, 1700, 1800, 1850];
const LAST = 1885;
/** A snapshot shape shows while states cover at most this share of it. */
const COVERED = 0.3;

const overrides = json('pipeline/state-overrides.json');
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
      geometry, cells: cellsOf(geometry), title, qid, key: p.MemberOf ? p.MemberOf.split(';')[0].replace(/^\(|\)$/g, '') : p.Name,
      n: p.Name, s: year(p.FromYear), e: Math.min(LAST, year(p.ToYear)), of,
    };
  });
const FIRST = Math.min(...states.map((x) => x.s));
const byName = group(states, (x) => x.n), byTitle = group(states, (x) => x.title);
for (const [name, theirs] of Object.entries(overrides.same)) if (!byName.has(theirs)) throw new Error(`state-overrides.json: no state "${theirs}" for "${name}"`);
/** The states a snapshot's name stands for: the one in the overrides, else the same name or the same Wikipedia article. */
const sameAs = (name) => byName.get(overrides.same[name]) ?? [...new Set([...(byName.get(name) ?? []), ...(articles[name] ? byTitle.get(articles[name].title) ?? [] : [])])];

// ---------- Peoples: which snapshot shapes show in which years ----------
const changes = [...new Set([FIRST, ...states.flatMap((x) => [x.s, x.e + 1]), ...slices.map((x) => x.year)])]
  .filter((y) => y >= FIRST && y <= LAST).sort((a, b) => a - b);
const within = (y, [from, to]) => (from === null || y >= from) && (to === null || y <= to);
const people = [], oldNames = {}, owner = new Int32Array(CELLS);
let slice, shapes, runs;
for (const [i, y] of changes.entries()) {
  const until = (changes[i + 1] ?? LAST + 1) - 1;
  const now = slices.filter((x) => x.year <= y).at(-1);
  if (now !== slice) {
    slice = now;
    const topo = json(`pipeline/raw/a/${now.file}`);
    shapes = feature(topo, topo.objects.borders).features.filter((f) => f.geometry && f.properties.NAME.trim())
      .map((f) => ({ geometry: f.geometry, p: f.properties, cells: cellsOf(f.geometry), known: sameAs(f.properties.NAME) }));
    runs = new Map();
  }
  owner.fill(-1);
  const alive = states.filter((x) => x.s <= y && x.e >= y);
  alive.forEach((x, k) => { for (const c of x.cells) owner[c] = k; });
  const aliveNames = new Set(alive.map((x) => x.n)), shown = new Set(), hidden = [];
  for (const x of shapes) {
    const over = new Map();
    let all = 0, covered = 0;
    for (const c of x.cells) {
      const w = weight[rowOf(c)];
      all += w;
      if (owner[c] < 0) continue;
      covered += w;
      over.set(owner[c], (over.get(owner[c]) ?? 0) + w);
    }
    const { NAME } = x.p;
    // Cliopatria's own dates win for a state it has: the snapshot's copy only stands in for the time before.
    const gone = x.known.length && !overrides.keep.includes(NAME) && y >= Math.min(...x.known.map((k) => k.s));
    const dropped = NAME in overrides.drop && within(y, overrides.drop[NAME]);
    if (covered / all > COVERED || gone || dropped) { hidden.push({ NAME, over, all, known: x.known }); continue; }
    const n = overrides.rename[NAME]?.find(([a, b]) => within(y, [a, b]))?.[2] ?? NAME;
    // "Part of X" only while X is not known to be gone.
    const master = x.p.SUBJECTO && x.p.SUBJECTO !== NAME && !overrides.noSubject.includes(NAME) ? x.p.SUBJECTO : undefined;
    const masterStates = master ? sameAs(master) : [];
    const of = master && (!masterStates.length || masterStates.some((k) => k.s <= y && k.e >= y)) ? master : undefined;
    const last = runs.get(x);
    if (last?.e === y - 1 && last.n === n && last.of[0] === of) last.e = until;
    else {
      const run = { geometry: x.geometry, n, s: y, e: until, of: of ? [of] : [], key: of ?? n, snap: slice.year, was: NAME };
      runs.set(x, run);
      people.push(run);
    }
    shown.add(NAME);
    if (n !== NAME) (oldNames[NAME] ??= []).push([y, n]);
  }
  // Where a snapshot name that is no longer drawn has gone: its own state, else the state that covers most of it.
  for (const [NAME, parts] of group(hidden, (x) => x.NAME)) {
    if (shown.has(NAME) || aliveNames.has(NAME)) continue;
    const own = parts[0].known.find((k) => k.s <= y && k.e >= y);
    const over = new Map();
    let all = 0;
    for (const p of parts) { all += p.all; for (const [k, w] of p.over) over.set(k, (over.get(k) ?? 0) + w); }
    const [k, w] = [...over].sort((a, b) => b[1] - a[1])[0] ?? [];
    // The state it led to before keeps it while it still holds a fair part (France during the Hundred Years' War).
    const list = (oldNames[NAME] ??= []), before = list.at(-1)?.[1];
    const stays = [...over].some(([i, v]) => alive[i].n === before && v / all > COVERED / 2);
    list.push([y, own?.n ?? (stays ? before : w / all > COVERED / 2 ? alive[k].n : null)]);
  }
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
      properties: { n: x.n, s: x.s, e: x.e, a: x.a, at: x.at, key: x.key, ...(x.of.length && { of: x.of.join(', ') }), ...(x.snap !== undefined && { snap: x.snap }) },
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
// Snapshots older than the first state still show on their own.
const early = slices.filter((x) => x.year < FIRST);
for (const x of early) copyFileSync(`pipeline/raw/a/${x.file}`, `${OUT}/borders/a/${x.file}`);
manifest.tierA = early.map((x) => ({ year: x.year, file: `a/${x.file}` }));
manifest.states = {
  from: FIRST, files,
  // Every year in which something on the map changes (the marks on the date bar), and the snapshots the peoples come from.
  changes: [...new Set(all.flatMap((x) => [x.s, x.e + 1]))].filter((y) => y > FIRST && y <= LAST).sort((a, b) => a - b),
  snapshots: slices.filter((x, i) => (slices[i + 1]?.year ?? LAST + 1) > FIRST).map((x) => x.year),
};
writeFileSync(`${OUT}/borders/index.json`, JSON.stringify(manifest));

// presence: name -> [years its shape on the map changes, last year]. State runs and people runs of one name are joined.
const presence = {};
for (const x of early) for (const g of json(`pipeline/raw/a/${x.file}`).objects.borders.geometries) {
  const n = g.properties?.NAME?.trim();
  if (n) (presence[n] ??= { y: new Set(), e: -Infinity }).y.add(x.year);
}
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
