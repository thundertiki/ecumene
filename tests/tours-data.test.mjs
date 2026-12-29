// Checks every tour file in public/data/tours/index.json against the border and event data (npm run check:tours).
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readEvents } from '../pipeline/parts.mjs';
import { validateTour, stops } from '../src/tours';
import { onMap, pickBorders } from '../src/borders';
import { parseDate, isoDay } from '../src/dates';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const read = (f) => JSON.parse(readFileSync(join(DATA, f), 'utf-8'));
const index = read('tours/index.json');
const manifest = read('borders/index.json');
const cache = new Map();
const props = (file) => {
  if (!cache.has(file)) cache.set(file, read(`borders/${file}`).objects.borders.geometries.map((g) => g.properties ?? {}));
  return cache.get(file);
};
const articles = new Set(readEvents().map((e) => e[6]));

/** Does polity `ref` exist on the map at `date`? Same keys as share links (main.ts placeKey). */
function exists(ref, date) {
  const pick = pickBorders(parseDate(date), manifest);
  const all = props(pick.file);
  if (pick.tier === 'B') return all.some((p) => String(p.gwcode) === ref && onMap(p, pick));
  if (pick.at !== undefined) return all.some((p) => p.n === ref && onMap({ start: p.s, end: p.e }, pick));
  if (pick.tier === 'A') return all.some((p) => p.NAME === ref);
  return all.some((p) => String(p.name ?? p.NAME ?? p.sov) === ref);
}

describe('tour data', () => {
  it('every tour is valid and points at what is on the map, the sample fixture too', () => {
    const sample = JSON.parse(readFileSync(join(DATA, '..', '..', 'tests', 'fixtures', 'sample-tour.json'), 'utf-8'));
    expect(validateTour(sample)).toEqual([]);
    for (const s of stops(sample)) for (const ref of s.highlight ?? []) expect(exists(ref, s.date), `${s.id} ${ref}`).toBe(true);
    for (const entry of index) {
      const file = `tours/${entry.id}.json`;
      expect(existsSync(join(DATA, file)), `${file} is missing`).toBe(true);
      const t = read(file);
      expect(validateTour(t), entry.id).toEqual([]);
      expect(t.id).toBe(entry.id);
      expect(stops(t).length, `${entry.id}: index items count`).toBe(entry.items);

      const missing = [];
      for (const s of stops(t)) {
        for (const ref of s.highlight ?? []) if (!exists(ref, s.date)) missing.push(`${s.id}: highlight ${ref} not on the map at ${s.date}`);
        if (s.blocs) {
          const day = isoDay(parseDate(s.date));
          for (const b of t.blocs ?? []) {
            for (const m of b.members) {
              const active = isoDay(parseDate(m.from)) <= day && (!m.to || day < isoDay(parseDate(m.to)));
              if (active && !exists(m.ref, s.date)) missing.push(`${s.id}: bloc ${b.id} member ${m.ref} not on the map at ${s.date}`);
            }
          }
        }
        if ((s.kind === 'battle' || s.kind === 'event') && s.wiki && !articles.has(s.wiki)) {
          console.warn(`${entry.id}/${s.id}: "${s.wiki}" is not the article of an event`);
        }
      }
      expect(missing, entry.id).toEqual([]);
    }
  });
});
