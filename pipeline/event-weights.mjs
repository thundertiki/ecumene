// How well known each event is: the number of Wikipedia language editions with an article about it (the article's
// language links, which come from Wikidata, plus English). Adds it to public/data/events.json as the ninth value of
// each row; src/events.ts ranks by it. Run after events.mjs. Wikipedia limits the pace: it takes about 15 minutes, and
// picks up where it stopped (pipeline/raw/event-weights.json; delete that file to count again).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const FILE = 'public/data/events.json';
const DONE = 'pipeline/raw/event-weights.json';
const HEADERS = { 'User-Agent': 'open-history-map-pipeline/0.1 (build-time data for an educational map)' };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function query(params) {
  const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params });
  for (let attempt = 1; attempt <= 10; attempt++) {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) }).catch((e) => ({ status: e.name, headers: new Headers() }));
    if (res.ok) {
      const j = await res.json();
      if (j.error) throw new Error(JSON.stringify(j.error));
      return j;
    }
    await wait(Number(res.headers.get('retry-after')) || 5 * attempt);
  }
  throw new Error('gave up: run it again later, it goes on from here');
}

const events = JSON.parse(readFileSync(FILE, 'utf8'));
const titles = [...new Set(events.map((e) => e[6]))];
const editions = existsSync(DONE) ? JSON.parse(readFileSync(DONE, 'utf8')) : {}; // title -> editions, 0 when there is no such article
mkdirSync('pipeline/raw', { recursive: true });
const todo = titles.filter((t) => !(t in editions));
for (let i = 0; i < todo.length; i += 50) {
  const batch = todo.slice(i, i + 50);
  const links = new Map(); // article title -> language links
  const to = new Map(); // renamed since events.mjs ran
  for (let more = {}; more; ) {
    const j = await query({ prop: 'langlinks', lllimit: 'max', redirects: '1', titles: batch.join('|'), ...more });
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
  if (i % 500 === 0) console.log(`${i} of ${todo.length}`);
}
const gone = titles.filter((t) => !editions[t]);
// An article that is gone had one edition when events.mjs found it.
writeFileSync(FILE, JSON.stringify(events.map((e) => [...e.slice(0, 8), editions[e[6]] || 1])));
console.log(`${titles.length} articles; ${gone.length} not found${gone.length ? `: ${gone.join('; ')}` : ''}`);
