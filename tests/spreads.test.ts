import { describe, expect, it } from 'vitest';
import { parseHash, viewHash } from '../src/links';
import { type SpreadFile, ratingAt, reached, regionAt, roundYear, spreadLine, spreadStops, stepAfter } from '../src/spreads';
import { Stops } from '../src/timeline';

const place = (year: number): SpreadFile['places'][0] => ['X', 0, 0, year, null, 'k', 's'];
const rated = { what: 'Farming', levels: ['No farming', 'A little'], source: 's', years: [-8049, 950], regions: { 7: ['Here', '01'] as [string, string] }, step: 1, width: 360, runs: [0, 360 * 90 + 180, 7, 2, 0, 360 * 60 - 182] };
const file = { line: 'First farming', every: 100, places: [place(-5533), place(-5499), place(1788), place(1990)], starts: [], rated } as unknown as SpreadFile;

describe('spreads', () => {
  it('shows news at the end of its century', () => {
    expect([-5533, -5499, -98, 1, 2, 1788].map((y) => stepAfter(y, 100))).toEqual([-5499, -5499, 1, 1, 100, 1800]);
    expect(spreadStops(file, { y: 2026, m: 3, d: 1 })).toEqual([{ y: -5499 }, { y: 1800 }, { y: 2000 }]);
    const crops = { ...file, front: { cropland: { source: 's', from: 1, percent: 1, fine: 1700, every: 10 } } } as unknown as SpreadFile;
    const years = spreadStops(crops, { y: 2026, m: 3, d: 1 }).map((h) => h.y);
    expect(years.slice(0, 4)).toEqual([-5499, 1, 100, 200]);
    expect(years.slice(years.indexOf(1600), years.indexOf(1600) + 4)).toEqual([1600, 1700, 1710, 1720]);
    expect(years.slice(-2)).toEqual([2020, 2026]);
  });
  it('counts and says what was reached', () => {
    expect(reached(file.places, -5500)).toBe(1);
    expect(spreadLine(file, -5499)).toBe('First farming by 5,500 BC · 2 dated places');
    expect(spreadLine(file, -5533)).toBe('First farming by 5,534 BC · 1 dated place');
  });
  it('rounds old years only', () => {
    expect([-5533, 1788, 543].map(roundYear)).toEqual(['5,530 BC', '1788', 'AD 540']);
  });
  it('finds the region under a point, on its coast too', () => {
    expect(regionAt(rated, [0.5, -0.5])?.[0]).toBe('Here');
    expect(regionAt(rated, [3.5, -0.5])?.[0]).toBe('Here');
    expect(regionAt(rated, [9.5, -0.5])).toBeUndefined();
    expect(ratingAt(file, [0.5, -0.5], 1000)).toMatchObject({ level: 1, text: 'A little by AD 950, as rated by archaeologists' });
    expect(ratingAt(file, [0.5, -0.5], -9000)?.text).toContain('begin');
  });
  it('has its own dates for the arrows, and gives the old ones back', () => {
    const s = new Stops([{ y: 1 }, { y: 5 }]);
    s.only([{ y: 3 }]);
    s.add([{ y: 9 }]);
    expect(s.list).toEqual([{ y: 3 }]);
    s.only(null);
    expect(s.list.map((h) => h.y)).toEqual([1, 5, 9]);
  });
  it('goes into the link', () => {
    const h = viewHash({ y: -5499 }, { lng: 1, lat: 2 }, 3, undefined, 'farming');
    expect(h).toBe('#-5499/1.00,2.00,3.0&spread=farming');
    expect(parseHash(h)).toMatchObject({ date: { y: -5499 }, cam: { zoom: 3 }, spread: 'farming', place: undefined });
    expect(parseHash('#-5499&spread=farming')).toMatchObject({ date: { y: -5499 }, spread: 'farming' });
  });
});
