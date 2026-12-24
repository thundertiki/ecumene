// Historical capitals under the names they had then, from public/data/capitals.json (pipeline/capitals.mjs).
import { ordinal, parseDate, yearLabel } from './dates';

/** An astronomical year, or "YYYY-MM-DD" where the day is known. */
type When = number | string;
/** `to`: the first date it was no longer the capital; null = it still is. */
export type CapitalSpan = [from: When, to: When | null, name: string, polity: string];
/** `weight`: Wikipedia language editions with an article on the city. */
export type CapitalRow = [lon: number, lat: number, weight: number, title: string, spans: CapitalSpan[]];

const yearOf = (w: When) => (typeof w === 'number' ? w : Number(w.slice(0, 4)));
const start = (w: When) => (typeof w === 'number' ? ordinal({ y: w }) : ordinal(parseDate(w)!));

/**
 * When each span shows, as `ordinal` numbers, both ends included. A span that ends in a year without a known day shows
 * to the end of that year, unless the same city goes on under another name or polity.
 */
export function capitalSpans(row: CapitalRow): { from: number; to: number; name: string }[] {
  const spans = row[4];
  return spans.map(([from, to, name], i) => {
    const next = spans[i + 1];
    let end = Infinity;
    if (to !== null) end = typeof to === 'number' ? to * 10000 + 1231 : start(to) - 1;
    if (next) end = Math.min(end, start(next[0]) - 1);
    return { from: start(from), to: Math.min(end, 99999999), name };
  });
}

const years = ([from, to]: CapitalSpan) => (to === null ? `from ${yearLabel(yearOf(from))}` : `${yearLabel(yearOf(from))}–${yearLabel(yearOf(to))}`);
const bare = (title: string) => title.replace(/ \(.*\)$|, .*$/, '');

/** What the card says about a capital during one of its spans. */
export function capitalCard(row: CapitalRow, span: number) {
  const [, , , title, spans] = row;
  const s = spans[span];
  const place = bare(title);
  const others = spans.filter((x) => x !== s).map((x) => `${x[3]} ${years(x)}${x[2] === s[2] ? '' : ` (as ${x[2]})`}`);
  return {
    name: s[2],
    meta: [`Capital · ${s[3]} · ${years(s)}`, ...(place === s[2] ? [] : [`Now ${place}`])],
    text: others.length ? `Also the capital of: ${others.join('; ')}.` : '',
    title,
  };
}
