// The app icon: the globe of August 1914 in the map's own inks, inside a brass time track with its thumb. Draws every
// size used by the web app, the Windows installer and Android. Run by hand after changing it: node pipeline/icon.mjs
// (needs Chromium or Edge, as the page checks do, and ImageMagick for the .ico).
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { feature } from 'topojson-client';
import { assignInks, touchingKeys } from '../src/palette.ts';
import { launch } from '../tests/browser.mjs';

const DAY = '1914-08-04';
const CENTRE = [22, 33];
const rad = Math.PI / 180;

/** Orthographic view on a unit globe; points on the far side are moved to the rim, and the disc clips the rest. */
function project([lon, lat]) {
  const [l, p, p0] = [(lon - CENTRE[0]) * rad, lat * rad, CENTRE[1] * rad];
  let x = Math.cos(p) * Math.sin(l);
  let y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
  const front = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l) > 0;
  if (!front) [x, y] = [x, y].map((v) => v / (Math.hypot(x, y) || 1));
  return { x, y: -y, front };
}

const topo = JSON.parse(readFileSync('public/data/borders/b/cshapes.json', 'utf8'));
const keyOf = (p) => String(p.status === 'independent' ? p.gwcode : p.owner ?? p.gwcode);
const all = feature(topo, topo.objects.borders).features;
const inks = assignInks(all.map((f) => keyOf(f.properties)), touchingKeys(topo, keyOf));

/** Land as one path per ink, so an empire's inner borders disappear under its own colour (paint-order below). `step`: smallest detail kept, in globe radii; small icons need less. */
function land(step) {
  const paths = new Map();
  for (const f of all) {
    if (f.properties.start > DAY || f.properties.end < DAY || !f.geometry) continue;
    for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
      const pts = poly[0].map(project);
      if (!pts.some((p) => p.front)) continue;
      const kept = pts.filter((p, i, a) => i === 0 || Math.hypot(p.x - (a.last ?? a[0]).x, p.y - (a.last ?? a[0]).y) > step ? ((a.last = p), true) : false);
      const w = Math.max(...kept.map((p) => p.x)) - Math.min(...kept.map((p) => p.x));
      if (kept.length < 4 || w < step * 3) continue;
      const ink = inks.get(keyOf(f.properties));
      paths.set(ink, (paths.get(ink) ?? '') + 'M' + kept.map((p) => `${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join('L') + 'Z');
    }
  }
  return paths;
}

/** `shape`: 'tile' (rounded square), 'round', 'full' (square to the edge) or 'none' (no ground, for Android's own mask). */
function svg({ size, shape, scale = 1 }) {
  const small = size <= 48;
  const r = (small ? 36 : 34) * scale; // globe radius in a 100 box
  const ring = (small ? 44 : 43) * scale;
  const at = (deg, rr = ring) => [50 + rr * Math.sin(deg * rad), 50 - rr * Math.cos(deg * rad)].map((v) => v.toFixed(2)).join(' ');
  const [from, to, end] = [-130, 48, 130]; // the track is open at the bottom, like a dial
  const track = (a, b) => `M${at(a)}A${ring} ${ring} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b)}`;
  const w = (small ? 6 : 3.8) * scale;
  const [tx, ty] = at(to).split(' ');
  const line = small ? 0.05 : 0.026;
  const ground = shape === 'none' ? '' : shape === 'round' ? '<circle cx="50" cy="50" r="50" fill="url(#bg)"/>'
    : `<rect width="100" height="100" rx="${shape === 'tile' ? 22 : 0}" fill="url(#bg)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
<defs>
<radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#1b3350"/><stop offset="1" stop-color="#080d15"/></radialGradient>
<radialGradient id="sea" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#2a567f"/><stop offset="1" stop-color="#10273f"/></radialGradient>
<radialGradient id="shade" cx="36%" cy="28%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#04080f" stop-opacity="0"/><stop offset="1" stop-color="#04080f" stop-opacity=".6"/></radialGradient>
<clipPath id="disc"><circle r="1"/></clipPath>
</defs>
${ground}
<g transform="translate(50 50) scale(${r})"><circle r="1" fill="url(#sea)"/>
<g clip-path="url(#disc)" stroke="#0d141e" stroke-width="${line}" stroke-linejoin="round" paint-order="stroke" filter="saturate(1.35) brightness(1.15)">
${[...land(small ? 0.035 : 0.008)].map(([ink, d]) => `<path fill="${ink}" d="${d}"/>`).join('\n')}</g>
<circle r="1" fill="url(#shade)"/></g>
<g fill="none" stroke-linecap="round" stroke-width="${w}"><path d="${track(from, end)}" stroke="#ede7db" stroke-opacity=".22"/><path d="${track(from, to)}" stroke="#e9b655"/></g>
<circle cx="${tx}" cy="${ty}" r="${(small ? 7.5 : 5.6) * scale}" fill="#f6cf80" stroke="#0b1420" stroke-width="${(small ? 2.5 : 2) * scale}"/>
</svg>`;
}

const RES = 'android/app/src/main/res';
const dpi = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const tmp = mkdtempSync(join(tmpdir(), 'hg-icon-'));
const ICO = [16, 24, 32, 48, 64, 128, 256];
const jobs = [
  ['build/icon.png', { size: 1024, shape: 'tile' }],
  // Android's mask can cut away all but the middle 66 of 108: the foreground is drawn that much smaller.
  ['build/icon-foreground.png', { size: 432, shape: 'none', scale: 0.66 }],
  ['public/icons/icon-512.png', { size: 512, shape: 'tile' }],
  ['public/icons/icon-192.png', { size: 192, shape: 'tile' }],
  ['public/icons/maskable-512.png', { size: 512, shape: 'full', scale: 0.84 }],
  ['public/icons/apple-touch-icon.png', { size: 180, shape: 'full', scale: 0.96 }],
  ['public/icons/favicon-32.png', { size: 32, shape: 'tile' }],
  ...ICO.map((size) => [join(tmp, `${size}.png`), { size, shape: 'tile' }]),
  ...Object.entries(dpi).flatMap(([d, k]) => [
    [`${RES}/mipmap-${d}/ic_launcher.png`, { size: 48 * k, shape: 'tile' }],
    [`${RES}/mipmap-${d}/ic_launcher_round.png`, { size: 48 * k, shape: 'round', scale: 0.92 }],
    [`${RES}/mipmap-${d}/ic_launcher_foreground.png`, { size: 108 * k, shape: 'none', scale: 0.66 }],
  ]),
];

writeFileSync('build/icon.svg', svg({ size: 512, shape: 'tile' }));
const browser = await launch();
const page = await browser.newPage();
for (const [path, o] of jobs) {
  await page.setViewportSize({ width: o.size, height: o.size });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(o)}`);
  await page.screenshot({ path, omitBackground: true });
}
// The start screen of the Android app: the icon alone on the app's background, at each size Android asks for.
const splashes = readdirSync(RES).map((d) => `${RES}/${d}/splash.png`).filter(existsSync);
for (const path of splashes) {
  const png = readFileSync(path); // width and height sit at fixed places in a PNG
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  await page.setViewportSize({ width, height });
  const size = Math.round(Math.min(width, height) * 0.36);
  await page.setContent(`<style>*{margin:0}body{height:100vh;display:grid;place-items:center;background:#080d15}</style>${svg({ size, shape: 'none' })}`);
  await page.screenshot({ path });
}
await browser.close();
execFileSync(process.platform === 'win32' ? 'magick' : 'convert', [...ICO.map((s) => join(tmp, `${s}.png`)), 'build/icon.ico']);
console.log(jobs.length + splashes.length, 'pictures and build/icon.ico');
