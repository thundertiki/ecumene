import { describe, it, expect } from 'vitest';
import { parseDate, formatDate, yearLabel, isoDay, dayIndex, fromDayIndex } from '../src/dates';
import { MIN_YEAR, Stops, normalize, rulerAt, rulerDate } from '../src/timeline';
import { onMap, pickBorders, precisionText, Manifest } from '../src/borders';

const today = { y: 2026, m: 11, d: 3 };

describe('dates', () => {
  it('reads dates with BC and no year 0', () => {
    expect(parseDate('1 BC')).toEqual({ y: 0 });
    expect(parseDate('500 BC')).toEqual({ y: -499 });
    expect(yearLabel(0)).toBe('1 BC');
    expect(yearLabel(-499)).toBe('500 BC');
    expect(yearLabel(43)).toBe('AD 43');
    expect(yearLabel(-44999)).toBe('45,000 BC');
    expect(parseDate('45,000 BC')).toEqual({ y: -44999 });
    expect(parseDate('1914')).toEqual({ y: 1914 });
    expect(parseDate('1914-07-28')).toEqual({ y: 1914, m: 7, d: 28 });
    expect(parseDate('28 July 1914')).toEqual({ y: 1914, m: 7, d: 28 });
    expect(parseDate('Jul 1914')).toEqual({ y: 1914, m: 7, d: undefined });
    expect(parseDate('1914-13-01')).toBeNull();
    expect(parseDate('nonsense')).toBeNull();
    expect(formatDate({ y: 1990, m: 10, d: 3 })).toBe('3 Oct 1990');
    expect(isoDay({ y: 1886 })).toBe('1886-01-01');
    for (const i of [0, 1, 365, 36524, 45000]) expect(dayIndex(fromDayIndex(i))).toBe(i);
  });
});

describe('timeline', () => {
  const stops = new Stops([{ y: 1772 }, { y: 0 }, { y: -9999 }, { y: 1990, m: 10, d: 3 }, { y: 1775 }, { y: 0 }]);
  it('keeps dates in range and goes from one change to the next as their time allows', () => {
    expect(normalize({ y: 800, m: 5, d: 2 }, today)).toEqual({ y: 800 });
    expect(normalize({ y: 1700, m: 5, d: 2 }, today)).toEqual({ y: 1700, m: 5 });
    expect(normalize({ y: 1700 }, today)).toEqual({ y: 1700 });
    expect(normalize({ y: 1890, m: 10, d: 3 }, today)).toEqual({ y: 1890, m: 10, d: 3 });
    expect(normalize({ y: 1914 }, today)).toEqual({ y: 1914, m: 1, d: 1 });
    expect(normalize({ y: 1914, m: 2, d: 30 }, today)).toEqual({ y: 1914, m: 3, d: 2 });
    expect(normalize({ y: 2999 }, today)).toEqual(today);
    expect(normalize({ y: -900000 }, today)).toEqual({ y: MIN_YEAR });
    expect(stops.list.map((h) => h.y)).toEqual([-9999, 0, 1772, 1775, 1990]);
    expect(stops.after({ y: 1772 })).toEqual({ y: 1775 });
    expect(stops.before({ y: 1772, m: 5 })).toEqual({ y: 1772 });
    expect(stops.before({ y: 1990, m: 10, d: 3 })).toEqual({ y: 1775 });
    expect(stops.after({ y: 1990, m: 10, d: 3 })).toBeUndefined();
    expect(stops.before({ y: -9999 })).toBeUndefined();
  });
  it('the ruler finds every year, month and stop again at its place', () => {
    for (let y = -2999; y < 1886; y += 7) expect(rulerDate(rulerAt({ y }), stops.list, today)).toEqual({ y });
    for (const y of [MIN_YEAR, -150999, -10999, -9899, -3099]) expect(rulerDate(rulerAt({ y }), stops.list, today)).toEqual({ y });
    for (let i = 0; i < 140 * 12; i += 5) {
      const h = { y: 1886 + Math.floor(i / 12), m: (i % 12) + 1, d: 1 };
      expect(rulerDate(rulerAt(h), [], today)).toEqual(h);
    }
    for (const h of stops.list) expect(rulerDate(rulerAt(h), stops.list, today)).toEqual(h);
    expect(rulerDate(1e9, stops.list, today)).toEqual(today);
    expect(rulerDate(-50, stops.list, today)).toEqual({ y: MIN_YEAR });
  });
});

describe('borders', () => {
  const man: Manifest = {
    tierA: [
      { year: -7999, file: 'a/bc8000.json' },
      { year: -3999, file: 'a/bc4000.json' },
    ],
    states: {
      from: -3399, first: -3399, changes: [-499, -299, 1, 1885], snapshots: [-3999, -499, 1880],
      files: [{ from: -3399, to: 0, file: 's/bc3400.json' }, { from: 1, to: 1885, file: 's/1.json' }],
    },
    tierB: { start: '1886-01-01', end: '2019-12-31', file: 'b/cshapes.json', changes: ['1886-01-01', '1990-10-03'] },
    tierC: { file: 'c/ne.json' },
  };
  it('picks the borders of a date from the right file', () => {
    expect(pickBorders({ y: 1885, m: 12 }, man).tier).toBe('A');
    expect(pickBorders({ y: 1886, m: 1 }, man)).toMatchObject({ tier: 'B', iso: '1886-01-01' });
    expect(pickBorders({ y: 2019, m: 12, d: 31 }, man).tier).toBe('B');
    expect(pickBorders({ y: 2020, m: 1, d: 1 }, man).tier).toBe('C');
    expect(pickBorders({ y: -3400 }, man)).toMatchObject({ file: 'a/bc4000.json', snapshotYear: -3999 });
    expect(pickBorders({ y: -3400 }, man).at).toBeUndefined();
    expect(pickBorders({ y: -5000 }, man).file).toBe('a/bc8000.json');
    expect(pickBorders({ y: -50000 }, man).file).toBe('a/bc8000.json');
    expect(pickBorders({ y: -3399 }, man)).toMatchObject({ file: 's/bc3400.json', at: -3399, snapshotYear: -3999 });
    expect(pickBorders({ y: 0 }, man)).toMatchObject({ file: 's/bc3400.json', at: 0, snapshotYear: -499 });
    expect(pickBorders({ y: 1885, m: 12 }, man)).toMatchObject({ file: 's/1.json', at: 1885, snapshotYear: 1880 });
    expect(precisionText(pickBorders({ y: 1250 }, man), { y: 1250 })).toBe('Borders in 1250 · peoples c. 500 BC or earlier');
    const p = pickBorders({ y: 0 }, man);
    expect(onMap({ start: -30, end: 0 }, p)).toBe(true);
    expect(onMap({ start: 1, end: 14 }, p)).toBe(false);
    expect(onMap({ name: 'France' }, pickBorders({ y: 2020 }, man))).toBe(true);
  });
});

import { nameAt, nameList } from '../src/names';
describe('period names', () => {
  const p = { start: '1886-01-01', country_name: 'Germany (Prussia)', n0: 'Germany', f1: '1914-01-01', n1: 'German Empire' };
  it('picks the name in force on the day', () => {
    expect(nameAt(p, '1900-05-05')).toBe('Germany');
    expect(nameAt(p, '1914-01-01')).toBe('German Empire');
    expect(nameAt({ country_name: 'Mali' }, '1990-01-01')).toBe('Mali');
    expect(nameList(p)).toEqual([['1886-01-01', 'Germany'], ['1914-01-01', 'German Empire']]);
  });
});

import { search, Row } from '../src/search';
describe('search', () => {
  const rows: Row[] = [
    ['Roman Empire', 'A', 'Roman Empire', 0, 200, 1],
    ['Holy Roman Empire', 'A', 'Holy Roman Empire', 1000, 1783],
    ['Saxons', 'A', 'Saxons', 600, 799],
    ['Germany', 'B', '255', '1886-01-01', '1945-05-07'],
    ['Côte d’Ivoire', 'B', '437', '1960-08-07', '2019-12-31'],
  ];
  it('finds a name, prefix first, with its first date and span and folds accents', () => {
    expect(search(rows, 'roman').map((r) => r.name)).toEqual(['Roman Empire', 'Holy Roman Empire']);
    expect(search(rows, 'cote')[0].name).toBe('Côte d’Ivoire');
    const g = search(rows, 'germ')[0];
    expect(g.date).toBe('1886-01-01');
    expect(g.span).toContain('1945');
    expect(search(rows, 'cote')[0].span).toContain('now');
    expect(search(rows, 'roman')[0]).toMatchObject({ date: '0', span: '1 BC – AD 200' });
    expect(search(rows, 'saxons')[0].span).toBe('AD 600 – AD 799 (approximate)');
  });
});

import { changedFeatures } from '../src/changes';
describe('changedFeatures', () => {
  const f = (id: number, props: object) => ({ type: 'Feature' as const, id, geometry: null as any, properties: props });
  const fc = (...features: any[]) => ({ type: 'FeatureCollection' as const, features });
  const B = (iso: string) => ({ tier: 'B' as const, file: 'x', iso, year: 1990 });
  const all = fc(
    f(1, { gwcode: 265, start: '1949-10-07', end: '1990-10-02' }),
    f(2, { gwcode: 260, start: '1990-10-03', end: '2019-12-31' }),
    f(3, { gwcode: 220, start: '1886-01-01', end: '2019-12-31' })
  );
  it('tier B and tier A: the states whose borders are new', () => {
    expect(changedFeatures(all, B('1990-10-02'), all, B('1990-10-03')).map((x) => x.id)).toEqual([2]);
    expect(changedFeatures(all, B('1990-10-03'), all, B('1990-10-02')).map((x) => x.id)).toEqual([1]);
    {
      const at = (y: number, file = 's') => ({ tier: 'A' as const, file, at: y, year: y });
      const all = fc(
        f(1, { NAME: 'Rome', start: -30, end: 0, area: 900 }), f(2, { NAME: 'Rome', start: 1, end: 14, area: 1000 }),
        f(3, { NAME: 'Parthia', start: -30, end: 50, area: 700 }), f(4, { NAME: 'Celts', start: 1, end: 99, area: 50, snap: 1 }),
        f(5, { NAME: 'Kush', start: 1, end: 50, area: 300 }), f(6, { NAME: 'Han', start: -30, end: 0, area: 800 }), f(7, { NAME: 'Han', start: 1, end: 9, area: 801 })
      );
      expect(changedFeatures(all, at(0), all, at(1)).map((x) => x.id)).toEqual([5, 2]); // the largest change first, no retraced shapes
      expect(changedFeatures(all, at(0, 'other file'), fc(...all.features), at(1), true).map((x) => x.id)).toEqual([5, 2]);
      expect(changedFeatures(all, at(-20), all, at(10))).toEqual([]);
      expect(changedFeatures(all, at(2), all, at(2), true)).toEqual([]);
    }
  });
});

import type { Feature, FeatureCollection } from 'geojson';
import { buildMesh, choose } from '../src/mesh';
describe('shapes for quick dates', () => {
  const square = (x: number, y: number, size: number, properties: object): Feature =>
    ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]] } });
  const file: FeatureCollection = { type: 'FeatureCollection', features: [
    square(0, 0, 5, { start: 1, end: 10, _c: '#ff0000' }), square(10, 0, 5, { start: 5, end: 20, _c: '#00ff00' }),
    square(0, 0, 60, { start: 1, end: 20, _c: '#0000ff', snap: 1 }),
  ] };
  const mesh = buildMesh(file);
  it('picks the shapes of a date, peoples first', () => {
    const to = new Uint32Array(mesh.triangles.length);
    expect(mesh.states).toBe(1);
    const count = (now: number) => choose(mesh, now, mesh.triangles, mesh.trianglesAt, to, mesh.states) / 3;
    expect([0, 1, 5, 10, 11, 20, 21].map(count)).toEqual([0, 2, 4, 4, 2, 2, 0]);
  });
});

import { rulerLines, atYear } from '../src/rulers';
describe('rulers', () => {
  const data = {
    h: [[-27, 14, 'Augustus'], [14, 37, 'Tiberius'], [-27, null, 'Emperor (generic)']] as [number | null, number | null, string][],
    c: [[null, null, 'Rome']] as [number | null, number | null, string][],
  };
  it('names the ruler and capital of a year, the most specific ruler for a year', () => {
    expect(atYear(data.h, 20)[0][2]).toBe('Tiberius');
    expect(atYear(data.h, -100)).toEqual([]);
    const l = rulerLines(data, 20);
    expect(l[0].label).toBe('Rulers');
    expect(l[0].text).toContain('Tiberius (AD 14–AD 37)');
    expect(l[1]).toEqual({ label: 'Capital', text: 'Rome' });
    expect(rulerLines(undefined, 20)).toEqual([]);
  });
});
