// Dated names for the states the snapshots name wrongly or late (build.mjs takes 1886+ names from maps of 1880, 1900,
// 1914, 1920..., so 1918 said "USSR" and 1920 "Yugoslavia"). Rewrites the names in borders/b/cshapes.json in place; run
// after build.mjs and before search.mjs. Running it twice changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';

/** CShapes code -> [first day, name]; the last name runs to `until` (default: to the end of the last feature). */
const FIXES = {
  255: { until: '1945-05-07', names: [['1886-01-01', 'German Empire'], ['1918-11-09', 'Germany']] },
  300: { names: [['1886-01-01', 'Austria-Hungary']] },
  325: { until: '1919-09-09', names: [['1886-01-01', 'Italy']] },
  345: { until: '1991-11-19', names: [['1918-12-01', 'Kingdom of Serbs, Croats and Slovenes'], ['1929-10-03', 'Yugoslavia']] },
  365: { until: '1991-12-20', names: [['1886-01-01', 'Russian Empire'], ['1917-09-14', 'Russian Republic'], ['1917-11-07', 'Soviet Russia'], ['1922-12-30', 'USSR']] },
  640: { until: '2019-12-31', names: [['1886-01-01', 'Ottoman Empire'], ['1922-11-01', 'Turkey']] },
  710: { until: '1945-08-14', names: [['1886-01-01', 'Qing dynasty'], ['1912-02-12', 'Republic of China']] },
  200: { until: '2019-12-31', names: [['1886-01-01', 'United Kingdom of Great Britain and Ireland'], ['1921-12-06', 'United Kingdom']] },
};

const FILE = 'public/data/borders/b/cshapes.json';
const topo = JSON.parse(readFileSync(FILE, 'utf8'));
let changed = 0;
for (const layer of ['borders', 'labels']) {
  // Labels carry no code: they follow the border feature with the same fid.
  const code = new Map(topo.objects.borders.geometries.map((g) => [g.properties.fid, g.properties.gwcode]));
  for (const { properties: p } of topo.objects[layer].geometries) {
    const fix = FIXES[code.get(p.fid)];
    if (!fix || (fix.until && p.start > fix.until)) continue;
    const list = fix.names.filter(([from], i) => from <= p.end && (fix.names[i + 1]?.[0] ?? '9999') > p.start);
    const was = JSON.stringify(p);
    for (let k = 1; k < 6; k++) { delete p[`f${k}`]; delete p[`n${k}`]; }
    list.forEach(([from, name], k) => {
      p[`n${k}`] = name;
      if (k) p[`f${k}`] = from;
    });
    if (JSON.stringify(p) !== was) changed++;
  }
}
writeFileSync(FILE, JSON.stringify(topo));
console.log(`${changed} features renamed`);
