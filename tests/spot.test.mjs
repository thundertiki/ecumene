// Who held a spot: the joined list against the map itself, asked year by year.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { readLayers } from '../src/border-file';
import { onMap, pickBorders } from '../src/borders';
import { covers } from '../src/globe-shapes';
import { nameAt } from '../src/names';
import { during, joinPieces, piecesAt, spotFiles } from '../src/spot';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/data/borders/${f}`, import.meta.url), 'utf-8'));
const manifest = read('index.json');
const files = spotFiles(manifest).map((f) => ({ ...f, borders: readLayers(read(f.file), f.tier).borders }));

describe('who held a spot', () => {
  it('says on any date what the map shows there', () => {
    // Rome, Accra, Kraków, Sydney
    for (const at of [[12.5, 41.9], [-0.2, 5.6], [19.94, 50.06], [151, -33.7]]) {
      const list = joinPieces(files.flatMap((f) => piecesAt(f.borders, f, at)));
      expect(list.length).toBeGreaterThan(3);
      const dates = [-200000, -9000, -3400, -3399, -500, 0, 1, 410, 499, 500, 1199, 1200, 1500, 1885].map((y) => ({ y }))
        .concat([[1886, 1, 1], [1918, 11, 11], [1940, 1, 1], [1957, 3, 5], [1957, 3, 6], [1957, 3, 7], [2019, 12, 31], [2020, 1, 1], [2026, 1, 1]].map(([y, m, d]) => ({ y, m, d })));
      for (const h of dates) {
        const pick = pickBorders(h, manifest);
        const here = files.find((f) => f.file === pick.file).borders.features.filter((f) => onMap(f.properties, pick) && covers(f.geometry, at)).map((f) => f.properties);
        const states = here.filter((p) => pick.tier !== 'A' || (pick.at !== undefined && p.snap === undefined));
        const names = (states.length ? states : here).map((p) => (pick.tier === 'B' ? nameAt(p, pick.iso) : p.NAME ?? p.name));
        expect([...new Set(list.filter((p) => during(p, h)).map((p) => p.name))].sort(), `${at} ${JSON.stringify(h)}`).toEqual([...new Set(names)].sort());
      }
    }
  });
});
