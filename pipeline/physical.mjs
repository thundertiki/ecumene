// Rivers and lakes (Natural Earth, public domain) -> public/data/physical.json, one TopoJSON with both.
// Finer rivers only in Europe, where the tours zoom in. Needs raw/ne/ (fetch.sh). Relief: relief.py.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import mapshaper from 'mapshaper';

const RAW = 'pipeline/raw/ne';
const read = (f) => JSON.parse(readFileSync(`${RAW}/${f}.geojson`, 'utf8')).features;
const inEurope = (g) => {
  const [x, y] = g.type === 'LineString' ? g.coordinates[0] : g.coordinates[0][0];
  return x > -11 && x < 42 && y > 35 && y < 60;
};
const river = (f, r) => ({ type: 'Feature', geometry: f.geometry, properties: { r } });
const rivers = [
  ...read('ne_10m_rivers_lake_centerlines').filter((f) => f.geometry && (f.properties.scalerank <= 6 || (f.properties.scalerank <= 9 && inEurope(f.geometry)))),
  ...read('ne_10m_rivers_europe').filter((f) => f.geometry && f.properties.scalerank <= 11),
].map((f) => river(f, f.properties.scalerank));
const lakes = read('ne_50m_lakes').filter((f) => f.properties.scalerank <= 3)
  .map((f) => ({ type: 'Feature', geometry: f.geometry, properties: {} }));

const out = await mapshaper.applyCommands(
  '-i rivers.json lakes.json combine-files -simplify weighted interval=2200 keep-shapes -o physical.json format=topojson quantization=12000 id-field=',
  { 'rivers.json': JSON.stringify({ type: 'FeatureCollection', features: rivers }), 'lakes.json': JSON.stringify({ type: 'FeatureCollection', features: lakes }) }
);
writeFileSync('public/data/physical.json', out['physical.json']);
console.log(`${rivers.length} rivers, ${lakes.length} lakes, ${(statSync('public/data/physical.json').size / 1e3).toFixed(0)} KB`);
