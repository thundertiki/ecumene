// Every subject of Spreads: the file's shape, a source for everything in it, those sources in LICENSES.md and About, and
// (farming) that well-known arrivals come out right.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { ABOUT } from '../src/about';
import { frontYears, reached } from '../src/spreads';

const DIR = new URL('../public/data/spreads/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
const licences = readFileSync(new URL('../LICENSES.md', DIR), 'utf8');
const index = read('index.json');

it('the index lists every file', () => {
  expect(index.map((e) => `${e.id}.json`).sort()).toEqual(readdirSync(DIR).filter((f) => f !== 'index.json').sort());
});

describe.each(index)('$id', (entry) => {
  const f = read(`${entry.id}.json`);
  const web = /^https:\/\//;

  it('is in order and complete', () => {
    expect(f.places.length).toBe(entry.places);
    expect(f.places.filter(([name, lon, lat, year], i) => !name || Math.abs(lon) > 180 || Math.abs(lat) > 85 || year < f.from || (i && year < f.places[i - 1][3]))).toEqual([]);
    expect(f.places.filter((p) => !f.kinds[p[5]])).toEqual([]);
    if (f.front) expect(frontYears(f.front).length).toBe(f.front.width * f.front.height);
    if (f.rated) {
      const { runs, regions, width, years } = f.rated;
      expect(runs.reduce((n, x, i) => n + (i % 2 ? x : 0), 0) % width).toBe(0);
      expect(runs.filter((id, i) => i % 2 === 0 && id && !regions[id])).toEqual([]);
      expect(Object.values(regions).filter(([, levels]) => levels.length !== years.length)).toEqual([]);
    }
  });

  it('names a source for every place, starting point, front and rating', () => {
    const used = [...f.places.map((p) => p[6]), ...f.starts.map((s) => s.source), ...(f.front ? [f.front.source] : []), ...(f.rated ? [f.rated.source] : [])];
    expect(used.filter((id) => !f.sources[id])).toEqual([]);
    expect(Object.keys(f.sources).filter((id) => !used.includes(id))).toEqual([]); // no credit for what is not there
    for (const s of Object.values(f.sources)) {
      expect(s.credit && s.title && s.short && s.licence).toBeTruthy();
      expect(s.url).toMatch(web);
      expect(s.licenceUrl).toMatch(web);
    }
    const own = [...f.places.filter((p) => p[6] === 'hand').map((p) => p[7]), ...f.starts];
    expect(own.filter((x) => !x?.cite || !web.test(x.url ?? ''))).toEqual([]);
  });

  it.each([['LICENSES.md', licences], ['About', ABOUT]])('has every source in %s', (_, text) => {
    // The same line or list entry holds the link, the licence and, for work of others, who made it.
    const parts = text.split(/\n(?=\s*<li>|\| )/);
    const missing = Object.entries(f.sources).filter(([id, s]) =>
      !parts.some((p) => p.includes(s.url) && p.includes(s.licenceUrl) && (['hand', 'own'].includes(id) || p.includes(s.credit))));
    expect(missing.map(([id]) => id)).toEqual([]);
  });
});

describe('farming', () => {
  const f = read('farming.json');
  /** The earliest places inside a box. */
  const first = (west, south, east, north) => f.places.filter(([, x, y]) => x >= west && x <= east && y >= south && y <= north)[0]?.[3];

  it.each([
    ['Greece', [20, 35.5, 26, 41], -7300, -6500],
    ['central Europe', [9, 47, 17, 52], -5800, -5400],
    ['Britain', [-6, 50.2, 1.5, 59], -4100, -3900],
    ['Japan', [129.5, 31, 141, 41], -1000, -700],
    ['the south-west of the USA', [-114, 31, -105, 37], -2150, -1900],
    ['southern Africa', [22, -35, 33, -24], 1, 400],
  ])('reached %s when it should', (_, box, from, to) => {
    expect(first(...box)).toBeGreaterThanOrEqual(from);
    expect(first(...box)).toBeLessThanOrEqual(to);
  });

  it('grows from nothing to every place', () => {
    expect(reached(f.places, f.from - 1)).toBe(0);
    expect(reached(f.places, 2026)).toBe(f.places.length);
  });
});
