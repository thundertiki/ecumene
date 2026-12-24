// Capitals layer: checks each line of capitals.txt against Wikidata (CC0) and Wikipedia at build time, and adds the
// place. Output: public/data/capitals.json = [[lon, lat, weight, wikipediaTitle, [[from, to, name, polity], ...]], ...]
//   from/to: astronomical year (1 BC = 0) or "YYYY-MM-DD" (from 1886, where Wikidata has the day); `to` is the first date it was no longer the capital, null =
//   still is. weight: Wikipedia language editions with an article on the city.
// A date counts as found when Wikidata gives that year for the polity or its capital, or when the article on the polity
// or the city gives it: in the infobox's own year fields, or in the same passage as the city's name. The name must be in
// one of the two articles. What is not found is left out and printed. Articles are kept in pipeline/raw/capitals.json;
// delete that file to fetch them again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const RAW = 'pipeline/raw/capitals.json';
const UA = { 'User-Agent': 'ecumene-pipeline/0.1 (open-source educational map)' };
const PASSAGE = 250; // characters either side of the year
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(host, params) {
  for (let a = 1; a <= 6; a++) {
    const r = await fetch(`https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params }), { headers: UA, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (r?.ok) {
      const j = await r.json();
      if (!j.error) return j;
    }
    await sleep(1000 * (Number(r?.headers.get('retry-after')) || 4 * a));
  }
  throw new Error(`${host} gave up: run it again later, it goes on from here`);
}

// ---- The list ----
const date = (s) => {
  if (!s) return null;
  if (s.includes('-')) return s;
  return s.endsWith('BC') ? 1 - parseInt(s) : Number(s);
};
const cities = readFileSync('pipeline/capitals.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
  const [title, spans] = l.split(' | ');
  return {
    title,
    spans: spans.split(' ; ').map((s) => {
      const m = s.trim().match(/^(\S+?)\.\.(\S*) (.+?) = (.+?)(?: > (.+))?$/);
      if (!m) throw new Error(`cannot read "${s}" (${title})`);
      return { from: date(m[1]), to: date(m[2]), name: m[3], source: m[4], polity: m[5] ?? m[4].replace(/ \(.*\)$/, '') };
    }),
  };
});

// ---- Articles and Wikidata items ----
const raw = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : { pages: {}, items: {} };
mkdirSync('pipeline/raw', { recursive: true });
const chunks = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
const titles = [...new Set(cities.flatMap((c) => [c.title, ...c.spans.map((s) => s.source)]))].filter((t) => !raw.pages[t]);
for (const batch of chunks(titles, 25)) {
  const to = new Map();
  const found = new Map();
  for (let more = {}; more; ) {
    const j = await get('en.wikipedia.org', { action: 'query', redirects: '1', prop: 'revisions|pageprops', ppprop: 'wikibase_item', rvprop: 'content', rvslots: 'main', titles: batch.join('|'), ...more });
    for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) to.set(r.from, r.to);
    for (const p of j.query.pages) {
      const f = found.get(p.title) ?? {};
      found.set(p.title, { item: f.item ?? p.pageprops?.wikibase_item, text: f.text ?? p.revisions?.[0].slots.main.content });
    }
    more = j.continue;
  }
  for (const t of batch) {
    let end = t;
    for (let n = 0; n < 4 && to.has(end); n++) end = to.get(end);
    if (found.get(end)?.text) raw.pages[t] = { title: end, ...found.get(end) };
  }
  writeFileSync(RAW, JSON.stringify(raw));
  await sleep(500);
}
const year = (t) => Number(t.match(/^[+-]\d+/)[0]) + (t[0] === '-' ? 1 : 0); // the API counts 1 BC as -1
const need = [...new Set(Object.values(raw.pages).map((p) => p.item).filter(Boolean))].filter((q) => !raw.items[q]);
for (const batch of chunks(need, 50)) {
  const j = await get('www.wikidata.org', { action: 'wbgetentities', ids: batch.join('|'), props: 'claims|sitelinks' });
  for (const [q, e] of Object.entries(j.entities)) {
    const years = [];
    const days = [];
    const time = (v) => {
      if (!v?.datavalue) return;
      const { time: t, precision, calendarmodel } = v.datavalue.value;
      years.push(year(t));
      if (precision >= 11 && year(t) >= 1886 && calendarmodel.endsWith('Q1985727')) days.push(t.slice(1, 11));
    };
    for (const p of ['P571', 'P576', 'P580', 'P582']) for (const s of e.claims?.[p] ?? []) time(s.mainsnak);
    for (const s of e.claims?.P36 ?? []) for (const p of ['P580', 'P582']) for (const v of s.qualifiers?.[p] ?? []) time(v);
    const at = (e.claims?.P625 ?? []).sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred'))[0]?.mainsnak.datavalue?.value;
    raw.items[q] = { years, days, at: at && [at.longitude, at.latitude], editions: Object.keys(e.sitelinks ?? {}).filter((s) => /^[a-z_]+wiki$/.test(s) && !['commonswiki', 'specieswiki', 'wikidatawiki', 'metawiki'].includes(s)).length };
  }
  writeFileSync(RAW, JSON.stringify(raw));
  await sleep(500);
}

// ---- Check ----
const plain = (s) => s.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, '$1').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&nbsp;|&thinsp;/g, ' ').replace(/[’ʻ]/g, "'");
const texts = new Map();
const textOf = (t) => {
  if (!texts.has(t)) texts.set(t, plain(raw.pages[t]?.text ?? ''));
  return texts.get(t);
};
const has = (d, polity, place, names) => {
  const y = typeof d === 'string' ? Number(d.slice(0, 4)) : d;
  if (raw.items[raw.pages[polity]?.item]?.years.includes(y)) return true;
  const digits = String(y <= 0 ? 1 - y : y);
  const re = new RegExp(`(?<![\\d,.])${digits}(?![\\d]|,\\d)`, 'g');
  for (const t of new Set([polity, place])) {
    const text = textOf(t);
    if (new RegExp(`\\|\\s*(year_start|year_end|date_start|date_end|established_date\\d*|life_span|abandoned)\\s*=[^\\n]*(?<!\\d)${digits}(?!\\d)`).test(text)) return true;
    for (const m of text.matchAll(re)) {
      const around = text.slice(Math.max(0, m.index - PASSAGE), m.index + PASSAGE);
      if (y <= 0 && !/\bbc/.test(around)) continue;
      if (t === place ? /capital|founded|seat|court|renamed|name|empire/.test(around) : names.some((n) => around.includes(n))) return true;
    }
  }
  return false;
};

const out = [];
const missing = [];
for (const c of cities) {
  const page = raw.pages[c.title];
  const item = raw.items[page?.item];
  if (!item?.at) { missing.push(`${c.title}: no article or no place`); continue; }
  const spans = c.spans.filter((s) => {
    const names = [...new Set([s.name, c.title.replace(/ \(.*\)$|, .*$/, ''), page.title.replace(/ \(.*\)$|, .*$/, '')])].map(plain);
    const no = [];
    if (!raw.pages[s.source]) no.push('no article');
    else {
      if (![s.source, c.title].some((t) => textOf(t).includes(plain(s.name)))) no.push('name');
      if (!has(s.from, s.source, c.title, names)) no.push(`from ${s.from}`);
      if (s.to !== null && !has(s.to, s.source, c.title, names)) no.push(`to ${s.to}`);
    }
    if (no.length) missing.push(`${c.title}: ${s.name}, ${s.source}: ${no.join(', ')}`);
    return !no.length;
  });
  // The day a change happened, where Wikidata has it for the polity: borders are day-exact from 1886.
  const exact = (d, source) => (typeof d === 'number' && d >= 1886 && raw.items[raw.pages[source].item]?.days.filter((x) => x.startsWith(`${d}-`)).sort()[0]) || d;
  for (const s of spans) [s.from, s.to] = [exact(s.from, s.source), exact(s.to, s.source)];
  spans.forEach((s, i) => {
    const next = spans[i + 1];
    if (!next || String(s.to).slice(0, 4) !== String(next.from).slice(0, 4)) return;
    if (typeof next.from === 'string') s.to = next.from;
    else if (typeof s.to === 'string') next.from = s.to;
  });
  if (spans.length) out.push([Math.round(item.at[0] * 1000) / 1000, Math.round(item.at[1] * 1000) / 1000, item.editions, page.title, spans.map((s) => [s.from, s.to, s.name, s.polity])]);
}
writeFileSync('public/data/capitals.json', JSON.stringify(out));
console.log(`${out.length} of ${cities.length} capitals; not found, left out:\n${missing.join('\n')}`);
