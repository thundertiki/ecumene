// Questions for the quiz "Who ruled here?": a city of today, a year, who ruled there and who could be mistaken for them, with
// what the map says about each. Only fair ones: well-known states, never a people (rough areas), a city well inside the borders
// (RINGS), and a year well inside the state's time there. Run after states.mjs, name-fixes.mjs, entities.mjs and summaries.mjs.
// Wikipedia limits the pace of counting language editions; they are kept in pipeline/raw/quiz-weights.json.
// Output: public/data/quiz.json, a list of `Question` (src/quiz.ts). `-v` prints every question; `--no-count` asks Wikipedia nothing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { readWiki } from './parts.mjs';

const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const DATA = 'public/data';
const RINGS = [40, 80]; // km from the pin: on each, every spot is the same state's or sea
const KNOWN = 30; // Wikipedia language editions a state needs to be asked about
const OPTION = 22; // and to be a wrong answer
const PER_STATE = 3, PER_CITY = 2, PER_ERA = 60;
const LONG = 50; // years between the question and another ruler of the place, so that a debated date cannot make both right

// ---- Rough edges of the data ----
/** Not a state someone ruled, or a name that says too little. */
const NOT_A_STATE = /peoples|tribes|culture|states$|kingdoms$|principalities|period|civili[sz]ation|cities|confederations|interregnum|warlords|unclaimed|occupation/i;
/** Names to leave out, and why: read the output of `-v` for more after the borders change. */
const DROP = new Set([
  'Greek Dark Ages', 'Tibetans', 'Kashmir', // a time, a people, a region
  'Tibet', // from 1912 whose it was is disputed
  'Annam', 'Arabia', // the name hides who ruled: France held Tonkin, and Muscat was Oman's
  'Assyrian Egypt', 'Netherlands Antilles', // the map has them in the wrong place
  'Barghawata Conference', 'Kingdom of Numidia', 'Gothia', // matched to an article about something else
  'German Confederation', // drawn over East Prussia, which was outside it, and it ruled nobody
  'Viking settlements', 'Livonian Conference', 'Qatar Dynasty', 'Cyprus Condominium', 'Peloponnesian League', // not a name to pick from
  'Kingdom of England', 'Aquitaine', // no question in London or Bordeaux
]);
/** Cities whose country of today is disputed, and names Natural Earth spells its own way. */
const NO_CITY = new Set(['Sevastopol', 'Simferopol', 'Kerch', 'Jerusalem', 'Donetsk', 'Luhansk', 'Laayoune',
  'Brest', 'Al Jawf', 'Dili']); // CShapes has them in Poland until 1945, in Egypt, and in Indonesia until 2002
const CITY = { Shenyeng: 'Shenyang', 'Nur-Sultan': 'Astana', Makkah: 'Mecca' };

// ---- Shapes ----
const rad = Math.PI / 180;
function km([x1, y1], [x2, y2]) {
  const a = Math.sin(((y2 - y1) * rad) / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin(((x2 - x1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
function bearing([x1, y1], [x2, y2]) {
  const d = (x2 - x1) * rad;
  const a = Math.atan2(Math.sin(d) * Math.cos(y2 * rad), Math.cos(y1 * rad) * Math.sin(y2 * rad) - Math.sin(y1 * rad) * Math.cos(y2 * rad) * Math.cos(d));
  return (a / rad + 360) % 360;
}
const step = ([x, y], angle, dist) => [x + ((dist / 111.2) * Math.sin(angle)) / Math.cos(y * rad), y + (dist / 111.2) * Math.cos(angle)];
function withBox(f) {
  const polygons = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  return {
    ...f.properties,
    parts: polygons.map((rings) => {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of rings[0]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
      return { rings, box };
    }),
  };
}
const inside = (f, [x, y]) => f.parts.some(({ rings, box }) => {
  if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return false;
  let hit = false;
  for (const ring of rings) for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) hit = !hit;
  }
  return hit;
});
const shapes = (file) => {
  const topo = read(`${DATA}/borders/${file}`);
  return feature(topo, topo.objects.borders).features.map(withBox);
};

/** The name a CShapes shape had on a day (as in src/names.ts). */
function nameAt(p, iso) {
  let name = p.n0 ?? p.country_name;
  for (let k = 1; p[`f${k}`]; k++) if (p[`f${k}`] <= iso) name = p[`n${k}`];
  return name.replace(/^(.+), (.+ of)$/, '$2 $1');
}

const manifest = read(`${DATA}/borders/index.json`);
const land = shapes('c/ne.json');
const early = manifest.states.files.filter((f) => f.to >= manifest.states.first).map((f) => ({ ...f, shapes: shapes(f.file).filter((s) => s.s <= f.to && s.e >= f.from) }));
const late = shapes(manifest.tierB.file).map((p) => ({ ...p, code: p.status === 'independent' ? String(p.gwcode) : p.status === 'colony' && p.owner ? String(p.owner) : null }));

/** Everything on the map in a year that is a state: { name, key, shape }. `key` null: disputed, occupied or under a mandate. */
const day = (y) => `${y}-07-01`;
const memo = new Map();
function statesIn(year) {
  if (memo.has(year)) return memo.get(year);
  let out;
  if (year < 1886) out = early.find((f) => year <= f.to).shapes.filter((s) => s.s <= year && s.e >= year && s.snap === undefined).map((shape) => ({ name: shape.n, of: shape.of, key: shape.n, shape }));
  else {
    const on = late.filter((s) => s.start <= day(year) && s.end >= day(year));
    const own = new Map(on.filter((s) => s.status === 'independent').map((s) => [String(s.gwcode), nameAt(s, day(year))]));
    out = on.map((shape) => ({ name: own.get(shape.code), key: own.has(shape.code) ? shape.code : null, colony: shape.status === 'colony' ? nameAt(shape, day(year)) : undefined, shape }));
  }
  if (memo.size > 60) memo.clear();
  memo.set(year, out);
  return out;
}
const rulersAt = (at, year) => statesIn(year).filter((s) => inside(s.shape, at));

// ---- Who ruled each city, as runs of years ----
const cities = read('pipeline/raw/ne_50m_places.geojson').features
  .map(({ properties: p }) => ({ name: CITY[p.name] ?? p.name, country: p.adm0name, at: [p.longitude, p.latitude].map((x) => Math.round(x * 100) / 100), rank: p.scalerank, pop: p.pop_max }))
  .filter((c) => c.rank <= 5 && !NO_CITY.has(c.name) && land.some((l) => inside(l, c.at)));

/** [{ key, name, of, from, to }]: before 1886 by state, after by country code. A year with two states at once is in both. */
function runsAt(at) {
  const runs = [];
  const add = (key, name, of, from, to, colony) => {
    const last = runs.find((r) => r.key === key && r.to >= from - 1 && r.from <= to + 1 && r.of === of && r.colony === colony);
    if (last) { last.from = Math.min(last.from, from); last.to = Math.max(last.to, to); }
    else runs.push({ key, name, of, from, to, colony });
  };
  for (const f of early) for (const s of f.shapes) if (s.snap === undefined && inside(s, at)) add(s.n, s.n, s.of, Math.max(s.s, f.from), Math.min(s.e, f.to));
  for (const s of late.filter((s) => inside(s, at)).sort((a, b) => a.start.localeCompare(b.start))) {
    const [from, to] = [s.start, s.end].map((d) => Number(d.slice(0, 4)));
    add(s.code, undefined, undefined, from, to, s.status === 'colony');
  }
  return runs.sort((a, b) => a.from - b.from);
}

// ---- How well known a state is, and its article ----
const states = read(`${DATA}/states.json`), entities = read(`${DATA}/entities.json`), { pages, qids } = readWiki();
/** Articles about countries of today: they say little about the past. */
const today = new Set(Object.values(qids));
const titleOf = (name, year) => (year < 1886 ? states[name]?.filter(([from]) => from <= year).pop()?.[1] : entities[name]?.title);

const DONE = 'pipeline/raw/quiz-weights.json';
const editions = existsSync(DONE) ? read(DONE) : {};
async function weigh(titles) {
  const todo = [...new Set(titles)].filter((t) => t && !(t in editions));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50), links = new Map(), to = new Map();
    for (let more = {}; more; ) {
      const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'langlinks', lllimit: 'max', redirects: '1', titles: batch.join('|'), ...more });
      let j;
      for (let attempt = 1; !j; attempt++) {
        if (attempt > 10) throw new Error('gave up: run it again later, it goes on from here');
        const res = await fetch(url, { headers: { 'User-Agent': 'ecumene-pipeline/0.1 (open-source educational map)' }, signal: AbortSignal.timeout(30000) }).catch(() => null);
        if (res?.ok) j = await res.json();
        else await new Promise((r) => setTimeout(r, 1000 * (Number(res?.headers.get('retry-after')) || 5 * attempt)));
      }
      if (j.error) throw new Error(JSON.stringify(j.error));
      for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) to.set(r.from, r.to);
      for (const p of j.query.pages) if (!p.missing) links.set(p.title, (links.get(p.title) ?? 0) + (p.langlinks?.length ?? 0));
      more = j.continue;
    }
    for (const t of batch) {
      let end = t;
      for (let n = 0; n < 4 && to.has(end); n++) end = to.get(end);
      editions[t] = links.has(end) ? links.get(end) + 1 : 0;
    }
    writeFileSync(DONE, JSON.stringify(editions));
    await new Promise((r) => setTimeout(r, 1500));
  }
}
if (!process.argv.includes('--no-count')) await weigh([...Object.values(states).flatMap((l) => l.map(([, t]) => t)), ...late.filter((s) => s.status === 'independent').flatMap((s) => [s.n0, s.n1, s.n2, s.n3, s.n4, s.n5, s.country_name].map((n) => entities[n]?.title))]);
const known = (name, year) => editions[titleOf(name, year)] ?? 0;

// ---- Words ----
const GENERIC = new Set('empire kingdom dynasty sultanate caliphate khanate republic emirate duchy grand state states united great confederation eastern western northern southern first second third new holy imperial federal federation democratic people union tsardom principality commonwealth ancient city crown league shogunate'.split(' '));
const words = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !GENERIC.has(w));
/** Do two names share a word, or most of one ("Venice", "Venetian")? Then one gives the other away, or both could be right. */
const alike = (a, b) => words(a).some((x) => words(b).some((y) => x.slice(0, 5) === y.slice(0, 5)));
/** The first sentence of an article, without what stands in brackets. */
function firstSentence(title) {
  const text = pages[title]?.e?.split('\n')[0];
  if (!text) return undefined;
  let plain = text;
  for (let n = 0; n < 4; n++) plain = plain.replace(/\s*\([^()]*\)/g, '');
  plain = plain.replace(/\s+([,.;])/g, '$1').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
  const m = plain.match(/^.{40,}?(?:[a-z]{3}|\d{2}|AD|CE|BC|[)"”])\.(?=\s+[A-Z"“]|$)/);
  const s = (m ? m[0] : plain).trim();
  return s.length <= 330 && /\.$/.test(s) ? s : undefined;
}
const WINDS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const rough = (d) => (d < 1000 ? Math.max(50, Math.round(d / 50) * 50) : Math.round(d / 100) * 100);
/** How far the nearest land of a state was, and which way. */
function nearest(at, shapesOf) {
  let best = [Infinity];
  for (const s of shapesOf) for (const { rings } of s.parts) for (const p of rings[0]) {
    const d = km(at, p);
    if (d < best[0]) best = [d, p];
  }
  return [rough(best[0]), WINDS[Math.round(bearing(at, best[1]) / 45) % 8], best[0]];
}

/** Is the pin well inside: around it only the same ruler, or sea? */
function deep(at, year, key) {
  const all = statesIn(year);
  for (const dist of RINGS) for (let i = 0; i < 16; i++) {
    const p = step(at, (i / 16) * 2 * Math.PI, dist);
    const here = all.filter((s) => inside(s.shape, p));
    if (here.some((s) => s.key !== key) || (!here.length && land.some((l) => inside(l, p)))) return false;
  }
  return true;
}

/** A round year near the middle of a run: a century or half of one if it fits, else ten years, else the middle. */
function yearsIn(from, to) {
  const out = [];
  const span = to - from;
  for (const share of [0.5, 0.25, 0.75]) {
    const mid = from + span * share;
    for (const by of [100, 50, 10, 5]) {
      const y = mid <= 0 ? 1 - Math.round((1 - mid) / by) * by : Math.round(mid / by) * by;
      if (y >= from && y <= to && y !== 0) { out.push(y); break; }
    }
  }
  return [...new Set(out)];
}

const eraOf = (y) => (y <= 0 ? 0 : y < 1000 ? 1 : y < 1500 ? 2 : y < 1886 ? 3 : 4);
const found = [];
for (const city of cities) {
  const runs = runsAt(city.at);
  for (const run of runs) {
    const margin = run.from >= 1886 || run.to > 1886 ? 2 : 15;
    if (!run.key || run.of) continue;
    for (const year of yearsIn(run.from + margin, run.to - margin)) {
      const here = rulersAt(city.at, year);
      if (here.length !== 1 || here[0].key !== run.key) continue;
      const [{ name, colony }] = here;
      const title = titleOf(name, year);
      if (!title || NOT_A_STATE.test(name) || DROP.has(name) || known(name, year) < KNOWN) continue;
      // Who it is today, or a name on the pin, must not give the answer.
      if (name.includes(city.country) || alike(name, city.country) || alike(name, city.name) || alike(title, city.country) || alike(title, city.name)) continue;
      if (!deep(city.at, year, run.key)) continue;
      // For a colony its own article says more about the place than its ruler's.
      const named = colony && !alike(colony, name) && !alike(colony, city.country) ? colony : undefined;
      const about = [named && entities[named]?.title, title].find((t) => t && !today.has(t) && firstSentence(t));
      if (!about && year < 1886) continue;
      // From 1886 on one code covers a state and what became of it (the Ottoman Empire and Turkey): only until then.
      let to = run.to;
      if (year >= 1886) for (to = year; to < run.to; to++) {
        const next = rulersAt(city.at, to + 1)[0];
        if (next?.key !== run.key || next.name.includes(city.country)) break;
      }

      const fits = (n, y) => {
        const t = titleOf(n, y);
        return n && t && t !== title && !NOT_A_STATE.test(n) && !DROP.has(n) && known(n, y) >= OPTION && !n.includes(city.country) && !alike(n, name) && !alike(t, title) && !alike(n, city.country) && !alike(n, city.name) && !alike(n, colony ?? '');
      };
      const others = new Map(); // name -> row
      // Who ruled the place long before or after.
      if (year < 1886) for (const r of runs) {
        if (r.of || !r.name || r.to > 1885 || !(r.to < year - LONG || r.from > year + LONG)) continue;
        if (runs.some((q) => q.key === r.key && q.from <= year + LONG && q.to >= year - LONG)) continue;
        if (Math.min(Math.abs(r.to - year), Math.abs(r.from - year)) > 500 || r.to - r.from < 10 || !fits(r.name, r.from)) continue;
        if (!others.has(r.name)) others.set(r.name, { name: r.name, from: r.from, to: r.to, score: known(r.name, r.from) + 25 });
      }
      // Who ruled elsewhere at the time, the nearer the better.
      const byKey = new Map();
      for (const s of statesIn(year)) if (s.key && s.key !== run.key && !s.of) byKey.set(s.key, [...(byKey.get(s.key) ?? []), s]);
      for (const [key, list] of byKey) {
        const n = list[0].name;
        if (others.has(n) || !fits(n, year) || runs.some((r) => r.key === key && r.from <= year + 10 && r.to >= year - 10)) continue;
        const [dist, wind, exact] = nearest(city.at, list.map((s) => s.shape));
        if (exact > 3500) continue;
        others.set(n, { name: n, km: dist, wind, score: Math.min(90, known(n, year)) - exact / 40 });
      }
      const list = [...others.values()].sort((a, b) => b.score - a.score);
      // The best of both kinds.
      const pick = [...list.filter((o) => o.from !== undefined).slice(0, 3), ...list.filter((o) => o.km !== undefined).slice(0, 5)].map(({ score, ...o }) => o);
      const distinct = pick.filter((o, i) => !pick.slice(0, i).some((q) => alike(q.name, o.name)));
      if (distinct.length < 3) continue;

            found.push({
        score: known(name, year) + (6 - city.rank) * 8,
        year, name, city, colony: named, title: about, fact: about && firstSentence(about),
        from: run.from <= (year < 1886 ? manifest.states.first : 1886) ? null : run.from,
        to: year < 1886 && to >= 1885 ? null : to,
        others: distinct,
      });
    }
  }
}

// ---- The best ones, spread over states, cities and eras ----
const perState = new Map(), perCity = new Map(), perEra = [0, 0, 0, 0, 0], chosen = [];
const count = (m, k) => m.get(k) ?? 0;
for (const pass of [1, 2, 3]) for (const q of found.toSorted((a, b) => b.score - a.score || a.year - b.year || a.city.name.localeCompare(b.city.name))) {
  if (chosen.includes(q) || perEra[eraOf(q.year)] >= PER_ERA || count(perState, q.name) >= Math.min(pass, PER_STATE) + (q.year >= 1886 ? 3 * (pass - 1) : 0) || count(perCity, q.city.name) >= PER_CITY) continue;
  if (chosen.some((c) => c.name === q.name && (km(c.city.at, q.city.at) < 400 || Math.abs(c.year - q.year) < 5))) continue;
  chosen.push(q);
  perEra[eraOf(q.year)]++;
  perState.set(q.name, count(perState, q.name) + 1);
  perCity.set(q.city.name, count(perCity, q.city.name) + 1);
}
chosen.sort((a, b) => a.year - b.year || a.city.name.localeCompare(b.city.name));
const out = chosen.map((q) => ({
  y: q.year, at: q.city.at, city: q.city.name, land: q.city.country, a: q.name, from: q.from, to: q.to,
  ...(q.colony && { colony: q.colony }), title: q.title, fact: q.fact, others: q.others,
}));
writeFileSync(`${DATA}/quiz.json`, `[\n${out.map((q) => JSON.stringify(q)).join(',\n')}\n]\n`);
console.log(`${found.length} fair, ${out.length} kept of ${perState.size} states; by era ${perEra.join(', ')}`);
if (process.argv.includes('-v')) for (const q of out) console.log(q.y, '|', q.city, '|', q.land, '|', q.a, q.colony ? `(${q.colony})` : '', `${q.from}..${q.to}`, '|', q.others.map((o) => o.name + (o.km ? ` ${o.km}${o.wind}` : ` ${o.from}..${o.to}`)).join('; '), '|', q.fact);
