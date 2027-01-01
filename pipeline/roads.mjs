// Roman roads: Itiner-e's 14,769 segments (78 MB) to one small file, public/data/roads.json. Lines are simplified to about a
// kilometre and a half, and joined by kind: `m` a main road, `c` its course is certain. Dates are left out on purpose: one
// segment in five has any, so the roads are the network of 300 BC to AD 300 as a whole.
// Usage: node pipeline/roads.mjs [metres]   (raw/itinere_roads.geojson is downloaded when it is not there)
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const RAW = path('raw/itinere_roads.geojson');
const OUT = path('../public/data/roads.json');
const metres = Number(process.argv[2] ?? 1500);

if (!existsSync(RAW)) {
  mkdirSync(path('raw'), { recursive: true });
  const r = await fetch('https://zenodo.org/records/17122148/files/itinere_roads.geojson?download=1');
  if (!r.ok) throw new Error(`zenodo ${r.status}`);
  writeFileSync(RAW, Buffer.from(await r.arrayBuffer()));
}
execFileSync('npx', [
  'mapshaper', RAW, '-each', 'm = Type == "Main Road" ? 1 : 0, c = Segment_s == "Certain" ? 1 : 0',
  '-simplify', 'dp', 'planar', `interval=${metres}`, '-dissolve', 'm,c', '-proj', 'wgs84', 'from=EPSG:3395',
  '-rename-layers', 'roads', '-o', OUT, 'format=topojson', 'quantization=20000', 'force',
], { stdio: 'inherit', shell: process.platform === 'win32' });
console.log(`${Math.round(statSync(OUT).size / 1024)} kB`);
