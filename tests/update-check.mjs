// A release that changes one data file: an installed copy fetches that file only, and keeps working without a
// connection. Builds the app twice and serves first one build, then the other, to the same browser.
// Usage: node tests/update-check.mjs (it needs no dev server).
import { createReadStream, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { launch } from './browser.mjs';

const CHANGED = 'data/capitals.json';
const tmp = mkdtempSync(join(tmpdir(), 'ecumene-update-'));
// Under page-checks.mjs the dev server's NODE_ENV is inherited, and a development build has no service worker.
process.env.NODE_ENV = 'production';
const make = async (name, publicDir) => {
  const outDir = join(tmp, name);
  await build({ publicDir, build: { outDir }, logLevel: 'error' });
  return outDir;
};
const first = await make('a', 'public');
cpSync('public', join(tmp, 'public'), { recursive: true });
writeFileSync(join(tmp, 'public', CHANGED), readFileSync(join(tmp, 'public', CHANGED), 'utf8') + '\n');
const second = await make('b', join(tmp, 'public'));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let root = first;
let online = true;
let log = [];
const server = createServer((req, res) => {
  if (!online) return req.socket.destroy();
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  const file = join(root, path);
  if (!existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  log.push(path);
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }); // as GitHub Pages
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
const check = (ok, what) => (console.log(ok ? 'PASS' : 'FAIL', what), ok || failed++);
const data = () => [...new Set(log.filter((p) => /^(data|fonts|relief|bathymetry)\//.test(p)))].sort();
/** Until nothing has been asked of the server for a while. */
const quiet = async (ms = 5000) => {
  for (let n = -1; n !== log.length; ) {
    n = log.length;
    await new Promise((r) => setTimeout(r, ms));
  }
};

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ready = () => page.waitForFunction(() => window.hg?.globe.map.loaded(), null, { timeout: 90000 });
const events = () => page.waitForFunction(() => window.hg.globe.map.querySourceFeatures('events').length > 0, null, { timeout: 30000 }).then(() => true, () => false);
const cardText = () => page.waitForSelector('#wiki .summary', { timeout: 30000 }).then(() => true, () => false);
// France in 1914.
const link = `${URL0}#1914-07-28/2.5,46.5,4.0/220`;

// First visit: what the first map asks for.
await page.goto(`${URL0}#1914-07-28`);
await ready();
const starts = log.filter((p) => /^data\/(events|wiki)/.test(p));
const size = (p) => gzipSync(readFileSync(join(first, p))).length;
console.log('events and summaries loaded by the first map:', starts.join(' '), `(${Math.round(starts.reduce((n, p) => n + size(p), 0) / 1000)} kB compressed)`);
check(!starts.some((p) => p.startsWith('data/wiki')) && starts.filter((p) => /events\/\d/.test(p) || /events\/-/.test(p)).length <= 3, 'the first map asks for the events near its date only');

// Second visit, now under the service worker: a card, then everything that loads in the background.
await page.evaluate(() => navigator.serviceWorker.ready);
await page.goto('about:blank');
await page.goto(link);
await ready();
check(await cardText(), 'the card of France has its article');
await quiet();

// The new release. What the device holds by now: none of it may be fetched again, but for the changed file. (A map
// tile the earlier views never asked for may still load: which tiles a view asks for differs from machine to machine.)
const held = new Set(await page.evaluate(async () =>
  (await (await caches.open('hg-data')).keys()).map((r) => decodeURIComponent(new URL(r.url).pathname).slice(1))));
root = second;
log = [];
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  const changed = new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
  await reg.update();
  await changed;
});
await page.reload();
await ready();
await cardText();
await quiet();
const again = data().filter((p) => held.has(p));
const fresh = data().filter((p) => !held.has(p));
if (fresh.length) console.log(`loaded for the first time after the update: ${fresh.join(' ')}`);
check(held.has(CHANGED) && again.join() === CHANGED, `the update fetches again the changed file only: ${again.join(' ') || 'nothing'} (of ${held.size} held)`);

// Without a connection.
online = false;
await page.goto('about:blank');
await page.goto(link);
await ready();
check(await cardText(), 'offline: the card has its article');
check(await events(), 'offline: the events show');
for (const date of ['500 BC', '1650']) {
  await page.evaluate((d) => window.hg.setDate(d), date);
  check((await events()) && (await page.evaluate(() => !document.getElementById('precision').textContent.includes('loading'))), `offline: ${date} has borders and events`);
}
check(!errors.length, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);

await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
