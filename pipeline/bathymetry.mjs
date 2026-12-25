// Sea-floor depths (Natural Earth 10m bathymetry, public domain) -> public/bathymetry/<z>/<x>-<y>.webp,
// 512 px Web Mercator tiles (z 0-2, 21 tiles total). Raster tiles avoid vector triangulation per frame on phones.
// Needs pipeline/raw/ne/ne_10m_bathymetry_*.geojson (fetch.sh) and ImageMagick (`convert`).
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import mapshaper from 'mapshaper';

const RAW = 'pipeline/raw/ne';
const OUT = 'public/bathymetry';
const Z = 2;
const SIZE = 512 * 2 ** Z; // 2048 px at z=2
const SHELF = '#1f4f70';
const BANDS = [
  ['ne_10m_bathymetry_K_200', '#184260'],
  ['ne_10m_bathymetry_J_1000', '#143651'],
  ['ne_10m_bathymetry_H_3000', '#102b43'],
  ['ne_10m_bathymetry_F_5000', '#0b2035'],
];

const MAX_LAT = 85.05112878;
const proj = ([lon, lat]) => {
  const x = ((lon + 180) / 360) * SIZE;
  const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const r = (clamped * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2) * SIZE;
  return `${x.toFixed(1)},${y.toFixed(1)}`;
};

function ringPath(ring) {
  return 'M' + ring.map(proj).join('L') + 'Z';
}

function geomPath(g) {
  if (!g) return '';
  if (g.type === 'Polygon') return g.coordinates.map(ringPath).join('');
  if (g.type === 'MultiPolygon') return g.coordinates.flatMap((p) => p.map(ringPath)).join('');
  return '';
}

const paths = [];
for (const [file, color] of BANDS) {
  const raw = readFileSync(`${RAW}/${file}.geojson`, 'utf8');
  const out = await mapshaper.applyCommands(
    '-i in.json -dissolve -simplify weighted 2.5% keep-shapes -filter-islands min-area=500km2 -o out.json format=geojson geojson-type=FeatureCollection precision=0.01',
    { 'in.json': raw }
  );
  const fc = JSON.parse(out['out.json']);
  const d = fc.features.map((f) => geomPath(f.geometry)).join('');
  paths.push(`<path fill="${color}" fill-rule="evenodd" d="${d}"/>`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
<rect width="${SIZE}" height="${SIZE}" fill="${SHELF}"/>
${paths.join('\n')}
</svg>`;

rmSync(OUT, { recursive: true, force: true });
const master = '/tmp/ecumene-bathy-master.png';
writeFileSync('/tmp/ecumene-bathy.svg', svg);
execFileSync('convert', ['/tmp/ecumene-bathy.svg', '-blur', '0x0.6', master]);

let totalBytes = 0;
let count = 0;
for (let z = 0; z <= Z; z++) {
  const n = 2 ** z;
  const dim = 512 * n;
  const level = `/tmp/ecumene-bathy-z${z}.png`;
  execFileSync('convert', [master, '-resize', `${dim}x${dim}!`, level]);
  mkdirSync(`${OUT}/${z}`, { recursive: true });
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dest = `${OUT}/${z}/${x}-${y}.webp`;
      execFileSync('convert', [level, '-crop', `512x512+${x * 512}+${y * 512}`, '+repage', '-quality', '78', dest]);
      totalBytes += statSync(dest).size;
      count++;
    }
  }
}
console.log(`${count} tiles, ${(totalBytes / 1e3).toFixed(0)} KB total`);
