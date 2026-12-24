// The Wikipedia article and Wikidata id behind each of Cliopatria's links, with redirects followed ("Denmark-Norway" ->
// "Denmark–Norway"), into pipeline/raw/cliopatria/titles.json. Run after fetch.sh and before states.mjs. About a minute.
import { readFileSync, writeFileSync } from 'node:fs';

const UA = 'ecumene-pipeline/0.1 (open-source educational map)';
const titles = [...new Set(JSON.parse(readFileSync('pipeline/raw/cliopatria/cliopatria.geojson', 'utf8')).features
  .filter(({ properties: p }) => !p.Name.startsWith('(') && p.FromYear < 1886 && p.Wikipedia).map((f) => f.properties.Wikipedia))];
const out = {}, bad = [];
for (let i = 0; i < titles.length; i += 50) {
  const batch = titles.slice(i, i + 50);
  const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1' +
    '&prop=pageprops&ppprop=wikibase_item|disambiguation&titles=' + encodeURIComponent(batch.join('|'));
  let j;
  for (let attempt = 0; !j; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (res.ok) j = await res.json();
    else if (attempt >= 6) throw new Error(`Wikipedia API ${res.status} after retries`);
    else await new Promise((r) => setTimeout(r, Number(res.headers.get('retry-after')) * 1000 || 5000 * 2 ** attempt));
  }
  const norm = Object.fromEntries((j.query.normalized || []).map((n) => [n.from, n.to]));
  const redir = Object.fromEntries((j.query.redirects || []).map((n) => [n.from, n.to]));
  const pages = Object.fromEntries(j.query.pages.map((p) => [p.title, p]));
  for (const t of batch) {
    const p = pages[redir[norm[t] || t] || norm[t] || t];
    if (p && !p.missing && p.pageprops?.disambiguation === undefined) out[t] = [p.title, p.pageprops?.wikibase_item ?? null];
    else bad.push(t);
  }
  await new Promise((r) => setTimeout(r, 1500));
}
writeFileSync('pipeline/raw/cliopatria/titles.json', JSON.stringify(out));
console.log(`${Object.keys(out).length} of ${titles.length} articles found`);
if (bad.length) console.log('Not found: ' + bad.join(' | '));
