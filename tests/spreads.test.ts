import { describe, expect, it } from 'vitest';
import { type SpreadFile, ratingAt, regionAt, spreadStops, stepAfter } from '../src/spreads';

const place = (year: number): SpreadFile['places'][0] => ['X', 0, 0, year, null, 'k', 's'];
const rated = { what: 'Farming', levels: ['No farming', 'A little'], source: 's', years: [-8049, 950], regions: { 7: ['Here', '01'] as [string, string] }, step: 1, width: 360, runs: [0, 360 * 90 + 180, 7, 2, 0, 360 * 60 - 182] };
const file = { line: 'First farming', every: 100, places: [place(-5533), place(-5499), place(1788), place(1990)], starts: [], rated } as unknown as SpreadFile;

describe('spreads', () => {
  it('shows news at the end of its century and the region under a point', () => {
    expect([-5533, -5499, -98, 1, 2, 1788].map((y) => stepAfter(y, 100))).toEqual([-5499, -5499, 1, 1, 100, 1800]);
    expect(spreadStops(file, { y: 2026, m: 3, d: 1 })).toEqual([{ y: -5499 }, { y: 1800 }, { y: 2000 }]);
    const crops = { ...file, front: { cropland: { source: 's', from: 1, percent: 1, fine: 1700, every: 10 } } } as unknown as SpreadFile;
    const years = spreadStops(crops, { y: 2026, m: 3, d: 1 }).map((h) => h.y);
    expect(years.slice(0, 4)).toEqual([-5499, 1, 100, 200]);
    expect(years.slice(years.indexOf(1600), years.indexOf(1600) + 4)).toEqual([1600, 1700, 1710, 1720]);
    expect(years.slice(-2)).toEqual([2020, 2026]);
    expect(regionAt(rated, [0.5, -0.5])?.[0]).toBe('Here');
    expect(regionAt(rated, [3.5, -0.5])?.[0]).toBe('Here');
    expect(regionAt(rated, [9.5, -0.5])).toBeUndefined();
    expect(ratingAt(file, [0.5, -0.5], 1000)).toMatchObject({ level: 1, text: 'A little by AD 950, as rated by archaeologists' });
    expect(ratingAt(file, [0.5, -0.5], -9000)?.text).toContain('begin');
  });
});
