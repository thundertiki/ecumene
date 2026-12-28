// Service worker template: vite.config.ts fills in the cache name, the app-shell list and the data files with their
// hashes, and writes dist/sw.js. The app shell is cached on install under a name of its own per release. Data files
// (everything from public/) are cached under their own hash in a cache that stays: they are cached the first time they
// load, so dates you have visited work offline, and an update downloads only those that changed. Pages load from the
// network first so updates show at once.
const CACHE = '__CACHE__';
const DATA = 'hg-data';
const SHELL = __SHELL__;
const FILES = __FILES__; // path -> hash
/** What the app needs to start: cached on install, without waiting for a second visit. */
const FIRST = ['data/borders/index.json', 'data/entities.json', 'data/today.json', 'data/quiz.json', 'manifest.webmanifest', 'icons/icon-192.png'];
const scoped = (p) => new URL(p, self.registration.scope).href;
const keyOf = (path) => `${scoped(path)}?v=${FILES[path]}`;
/** The path under the app of a URL, decoded and without its query. */
const pathOf = (url) => decodeURIComponent(new URL(url).pathname.slice(new URL(self.registration.scope).pathname.length));

const hashOf = async (res) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);

/** Fetch a data file and keep it, if it is the one this release expects (a newer deploy may be on the server). */
async function download(path, cache) {
  // 'no-cache': ask the server, as the browser's own cache may still have the file of the release before.
  const res = await fetch(scoped(path), { cache: 'no-cache' });
  const right = res.ok && (await hashOf(res)) === FILES[path];
  if (right) await cache.put(keyOf(path), res.clone());
  return { res, right };
}

/**
 * Every data file this device has kept, in its new version, before the new release takes over: nothing that worked
 * offline stops working, and the files that changed together (the border index and its files) change together.
 */
async function update() {
  const data = await caches.open(DATA);
  const olds = [];
  for (const name of await caches.keys()) {
    if (name.startsWith('hg-') && name !== DATA) olds.push(await caches.open(name));
  }
  const held = new Set(FIRST);
  for (const c of [data, ...olds]) for (const req of await c.keys()) held.add(pathOf(req.url));
  const paths = [...held].filter((p) => Object.hasOwn(FILES, p));
  const one = async (path) => {
    if (await data.match(keyOf(path))) return;
    // Releases before this cache kept data with the app: take what is still the same.
    for (const c of olds) {
      const old = await c.match(scoped(path), { ignoreSearch: true });
      if (old && (await hashOf(old)) === FILES[path]) return data.put(keyOf(path), old);
    }
    if (!(await download(path, data)).right) throw new Error(`could not update ${path}`);
  };
  for (let i = 0; i < paths.length; i += 6) await Promise.all(paths.slice(i, i + 6).map(one));
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL.map(scoped)))
      .then(update)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('hg-') && k !== CACHE && k !== DATA).map((k) => caches.delete(k)));
      const current = new Set(Object.keys(FILES).map(keyOf));
      const data = await caches.open(DATA);
      for (const req of await data.keys()) if (!current.has(req.url)) await data.delete(req);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // Copy it now: once the page has read the answer it cannot be copied any more.
          if (res.ok) {
            const copy = res.clone();
            e.waitUntil(caches.open(CACHE).then((c) => c.put(scoped('./'), copy)));
          }
          return res;
        })
        .catch(() => caches.match(scoped('./')))
    );
    return;
  }
  const path = pathOf(req.url);
  if (Object.hasOwn(FILES, path)) {
    e.respondWith(
      caches.open(DATA).then(async (c) => (await c.match(keyOf(path))) ?? (await download(path, c)).res)
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    })
  );
});
