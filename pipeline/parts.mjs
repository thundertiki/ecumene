// The events and the Wikipedia summaries are kept in parts by era, so that the app loads what is on show first. Every
// script and test reads and writes them through here.
//   public/data/events/index.json = [first year of each part], events/<year>.json = rows (see events.mjs)
//   public/data/wiki/index.json = { qids, parts: { <year>: [titles] } }, wiki/<year>.json = { title: page }
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

/** The first year of each part; the first one also takes everything before it. */
export const ERAS = [-10000, 1000, 1500, 1700, 1800, 1886, 1945];
const eraOf = (year) => ERAS.filter((from) => from <= year).at(-1) ?? ERAS[0];

const DATA = 'public/data';
const read = (f, none) => (existsSync(`${DATA}/${f}`) ? JSON.parse(readFileSync(`${DATA}/${f}`, 'utf8')) : none);

/** Replace a folder of parts. */
function write(dir, index, parts) {
  rmSync(`${DATA}/${dir}`, { recursive: true, force: true });
  mkdirSync(`${DATA}/${dir}`, { recursive: true });
  writeFileSync(`${DATA}/${dir}/index.json`, JSON.stringify(index));
  for (const [from, part] of parts) writeFileSync(`${DATA}/${dir}/${from}.json`, JSON.stringify(part));
}

export const readEvents = () => read('events/index.json', []).flatMap((from) => read(`events/${from}.json`));

export function writeEvents(rows) {
  const parts = ERAS.map((from) => [from, rows.filter((r) => eraOf(r[2]) === from)]);
  write('events', ERAS, parts);
}

export function readWiki() {
  const { qids, parts } = read('wiki/index.json', { qids: {}, parts: {} });
  const pages = Object.assign({}, ...Object.keys(parts).map((from) => read(`wiki/${from}.json`)));
  return { qids, pages };
}

/** Each summary goes with the earliest era it is wanted in; today's countries, and what no file dates, with the last. */
export function writeWiki({ qids, pages }) {
  const first = new Map(); // title -> year
  const at = (title, year) => title && year < (first.get(title) ?? Infinity) && first.set(title, year);
  const presence = read('presence.json', {});
  for (const [name, { title }] of Object.entries(read('entities.json', {}))) at(title, presence[name]?.[0][0] ?? Infinity);
  for (const list of Object.values(read('states.json', {}))) for (const [from, title] of list) at(title, from);
  for (const list of Object.values(read('eras.json', { eras: {} }).eras)) for (const [from, , title] of list) at(title, from);
  for (const row of readEvents()) at(row[6], row[2]);
  for (const title of Object.values(qids)) first.delete(title);
  const last = ERAS.at(-1);
  const parts = new Map(ERAS.map((from) => [from, {}]));
  for (const title of Object.keys(pages).sort()) parts.get(eraOf(first.get(title) ?? last))[title] = pages[title];
  write('wiki', { qids, parts: Object.fromEntries([...parts].map(([from, p]) => [from, Object.keys(p)])) }, parts);
}
