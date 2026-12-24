// The opening date for each day of the year: the best-known battle, siege, treaty or city founding on that day
// (events.json), or a change of borders (CShapes, 1886 on). Run after event-weights.mjs and name-fixes.mjs.
// Output: public/data/today.json = { "MM-DD": [date, "event" | "borders", label, lon, lat, key] }, read by src/opening.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');
const best = {}; // MM-DD -> [score, row]
const offer = (day, score, row) => {
  if (!best[day] || score > best[day][0]) best[day] = [score, row];
};

for (const [lon, lat, , label, type, , title, when, weight] of JSON.parse(readFileSync('public/data/events.json', 'utf8'))) {
  const m = when.match(/^(\d+) (\w+) (?:AD )?(\d+)$/);
  if (!m) continue;
  const [d, mo, y] = [Number(m[1]), MONTHS.indexOf(m[2]) + 1, Number(m[3])];
  // The app shows a day from 1886, a month from 1500 and a year before: the closer to "on this day" the better. A city's
  // article is about the city, not its founding (as in src/events.ts).
  const score = (type === 'city' ? weight / 5 : weight) * (y >= 1886 ? 1 : y >= 1500 ? 0.7 : 0.5);
  offer(`${two(mo)}-${two(d)}`, score, [`${String(y).padStart(4, '0')}-${two(mo)}-${two(d)}`, 'event', type === 'city' ? `${label} founded` : label, lon, lat, title]);
}

const topo = JSON.parse(readFileSync('public/data/borders/b/cshapes.json', 'utf8'));
const shapes = feature(topo, topo.objects.borders).features.map((f) => f.properties);
const points = new Map(feature(topo, topo.objects.labels).features.map((f) => [f.properties.fid, f.geometry.coordinates]));
const nameOn = (p) => {
  let name = p.n0 ?? p.country_name;
  for (let k = 1; p[`f${k}`] && p[`f${k}`] <= p.start; k++) name = p[`n${k}`];
  return name.replace(/^(.+), (.+ of)$/, '$2 $1'); // "Tanzania, United Republic of"
};
const changes = new Map();
for (const p of shapes) if (p.start > '1886-01-01') changes.set(p.start, [...(changes.get(p.start) ?? []), p]);
for (const [date, all] of changes) {
  // New states are the story of a day; a colony's outline moving is a footnote.
  const fresh = all.filter((p) => p.status === 'independent' && !shapes.some((q) => q.gwcode === p.gwcode && q.status === 'independent' && q.start < date));
  const shown = fresh.length ? fresh : all;
  const at = points.get(shown[0].fid);
  if (!at) continue;
  const names = shown.map(nameOn);
  const who = names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ');
  const label = fresh.length ? `New state${names.length > 1 ? 's' : ''}: ${who}` : `Borders change: ${who}`;
  offer(date.slice(5), fresh.length ? 60 : 18, [date, 'borders', label, ...at.map((x) => Math.round(x * 100) / 100), shown.map((p) => p.gwcode).join(',')]);
}
const out = Object.fromEntries(Object.entries(best).sort(([a], [b]) => a.localeCompare(b)).map(([k, [, row]]) => [k, row]));
writeFileSync('public/data/today.json', JSON.stringify(out));
const rows = Object.values(out);
console.log(`${rows.length} days; ${rows.filter((r) => r[1] === 'borders').length} border changes, ${rows.filter((r) => r[0] < '1886').length} before 1886`);
