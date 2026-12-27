import { describe, it, expect } from 'vitest';
import { parseDate, formatDate, yearLabel, isoDay, dayIndex, fromDayIndex } from '../src/dates';
import { MIN_YEAR, Stops, Strip, normalize, rulerAt, rulerDate, rulerStep, rulerTicks } from '../src/timeline';
import { onMap, pickBorders, precisionText, Manifest } from '../src/borders';

const today = { y: 2026, m: 11, d: 3 };

describe('dates', () => {
  it('handles BCE with no year 0', () => {
    expect(parseDate('1 BC')).toEqual({ y: 0 });
    expect(parseDate('500 BC')).toEqual({ y: -499 });
    expect(yearLabel(0)).toBe('1 BC');
    expect(yearLabel(-499)).toBe('500 BC');
    expect(yearLabel(43)).toBe('AD 43');
    expect(yearLabel(-44999)).toBe('45,000 BC');
    expect(parseDate('45,000 BC')).toEqual({ y: -44999 });
  });
  it('parses and formats common forms', () => {
    expect(parseDate('1914')).toEqual({ y: 1914 });
    expect(parseDate('1914-07-28')).toEqual({ y: 1914, m: 7, d: 28 });
    expect(parseDate('28 July 1914')).toEqual({ y: 1914, m: 7, d: 28 });
    expect(parseDate('Jul 1914')).toEqual({ y: 1914, m: 7, d: undefined });
    expect(parseDate('1914-13-01')).toBeNull();
    expect(parseDate('nonsense')).toBeNull();
    expect(formatDate({ y: 1990, m: 10, d: 3 })).toBe('3 Oct 1990');
    expect(isoDay({ y: 1886 })).toBe('1886-01-01');
  });
  it('day index round-trips', () => {
    for (const i of [0, 1, 365, 36524, 45000]) expect(dayIndex(fromDayIndex(i))).toBe(i);
  });
});

describe('timeline', () => {
  const stops = new Stops([{ y: 1772 }, { y: 0 }, { y: -9999 }, { y: 1990, m: 10, d: 3 }, { y: 1775 }, { y: 0 }]);
  it('keeps dates in range and as exact as their time allows', () => {
    expect(normalize({ y: 800, m: 5, d: 2 }, today)).toEqual({ y: 800 });
    expect(normalize({ y: 1700, m: 5, d: 2 }, today)).toEqual({ y: 1700, m: 5 });
    expect(normalize({ y: 1700 }, today)).toEqual({ y: 1700 });
    expect(normalize({ y: 1890, m: 10, d: 3 }, today)).toEqual({ y: 1890, m: 10, d: 3 });
    expect(normalize({ y: 1914 }, today)).toEqual({ y: 1914, m: 1, d: 1 });
    expect(normalize({ y: 1914, m: 2, d: 30 }, today)).toEqual({ y: 1914, m: 3, d: 2 });
    expect(normalize({ y: 2999 }, today)).toEqual(today);
    expect(normalize({ y: -900000 }, today)).toEqual({ y: MIN_YEAR });
  });
  it('goes from one change to the next, in order and once each', () => {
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
  it('near a change the ruler takes its day; between years it stays exact', () => {
    expect(rulerDate(rulerAt({ y: 1990, m: 10, d: 3 }) + 3, stops.list, today)).toEqual({ y: 1990, m: 10, d: 3 });
    expect(rulerDate(rulerAt({ y: 1773 }), stops.list, today)).toEqual({ y: 1773 });
    expect(rulerDate(rulerAt({ y: 1773 }), stops.list, today, 14)).toEqual({ y: 1772 });
  });
  it('arrow keys step across the edges of the ruler, there and back', () => {
    for (const [a, b] of [
      [{ y: 1885 }, { y: 1886, m: 1, d: 1 }], [{ y: 1886, m: 1, d: 1 }, { y: 1886, m: 2, d: 1 }], [{ y: 1913, m: 12, d: 1 }, { y: 1914, m: 1, d: 1 }],
      [{ y: 0 }, { y: 1 }], [{ y: -3099 }, { y: -2999 }], [{ y: -2999 }, { y: -2998 }], [{ y: -10999 }, { y: -9999 }], [{ y: -9999 }, { y: -9899 }],
    ]) {
      expect(rulerStep(a, 1, today)).toEqual(b);
      expect(rulerStep(b, -1, today)).toEqual(a);
    }
    expect(rulerStep(today, 1, today)).toEqual(today);
    expect(rulerStep({ y: 1914, m: 7, d: 28 }, -1, today)).toEqual({ y: 1914, m: 7, d: 1 });
    expect(rulerStep({ y: 1700, m: 5 }, -1, today)).toEqual({ y: 1700 });
  });
  it('the ruler names round years, in both ways of counting', () => {
    const labels = (y0: number, y1: number) => rulerTicks(rulerAt({ y: y0 }), rulerAt({ y: y1 }), today).filter((t) => t.label).map((t) => t.label);
    expect(labels(-25, 25)).toEqual(['20 BC', '10 BC', 'AD 10', 'AD 20']);
    expect(labels(1870, 1889)).toEqual(['1870', '1880', '1886', '1887', '1888', '1889']);
    expect(labels(-60000, -9999)).toEqual(['60,000 BC', '50,000 BC', '40,000 BC', '30,000 BC', '20,000 BC', '10,000 BC']);
    expect(labels(2025, 2400)).toEqual(['2025', '2026']);
  });
  it('the strip reaches from 300,000 BC to today and stops at changes', () => {
    const strip = new Strip(stops, today);
    expect(strip.date(0)).toEqual({ y: MIN_YEAR });
    expect(strip.date(1)).toEqual(today);
    for (const h of stops.list) expect(strip.date(strip.at(h))).toEqual(h);
    expect(strip.date(strip.at({ y: 1700 }))).toEqual({ y: 1772 });
    let last = -1;
    for (const h of [{ y: MIN_YEAR }, ...stops.list, today]) {
      expect(strip.at(h)).toBeGreaterThan(last);
      last = strip.at(h);
    }
  });
});

import { speedsFor } from '../src/timeline';
describe('speeds of Play', () => {
  it('leaves out what the device cannot keep up with, but never the slowest', () => {
    expect(speedsFor([])).toEqual([1, 2, 4, 8]);
    expect(speedsFor([20, 30, 25, 20])).toEqual([1, 2, 4, 8]);
    expect(speedsFor([200, 300, 240, 210])).toEqual([1, 2]);
    expect(speedsFor([3000, 3000, 3000])).toEqual([1]);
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
  it('picks tiers at the boundaries', () => {
    expect(pickBorders({ y: 1885, m: 12 }, man).tier).toBe('A');
    expect(pickBorders({ y: 1886, m: 1 }, man)).toMatchObject({ tier: 'B', iso: '1886-01-01' });
    expect(pickBorders({ y: 2019, m: 12, d: 31 }, man).tier).toBe('B');
    expect(pickBorders({ y: 2020, m: 1, d: 1 }, man).tier).toBe('C');
  });
  it('shows the latest earlier snapshot before the first states', () => {
    expect(pickBorders({ y: -3400 }, man)).toMatchObject({ file: 'a/bc4000.json', snapshotYear: -3999 });
    expect(pickBorders({ y: -3400 }, man).at).toBeUndefined();
    expect(pickBorders({ y: -5000 }, man).file).toBe('a/bc8000.json');
    expect(pickBorders({ y: -50000 }, man).file).toBe('a/bc8000.json');
  });
  it('names no borders before the first states', () => {
    const early = { ...man, states: { ...man.states, first: 100 } };
    expect(precisionText(pickBorders({ y: 50 }, early), { y: 50 })).toBe('Peoples and cultures, AD 50 · rough areas');
    expect(precisionText(pickBorders({ y: 100 }, early), { y: 100 })).toMatch(/^Borders in AD 100/);
  });
  it('filters by year from the first states on, and names the snapshot the peoples come from', () => {
    expect(pickBorders({ y: -3399 }, man)).toMatchObject({ file: 's/bc3400.json', at: -3399, snapshotYear: -3999 });
    expect(pickBorders({ y: 0 }, man)).toMatchObject({ file: 's/bc3400.json', at: 0, snapshotYear: -499 });
    expect(pickBorders({ y: 1885, m: 12 }, man)).toMatchObject({ file: 's/1.json', at: 1885, snapshotYear: 1880 });
    expect(precisionText(pickBorders({ y: 1250 }, man), { y: 1250 })).toBe('Borders in 1250 · peoples c. 500 BC or earlier');
  });
  it('knows what is on the map on a date', () => {
    const p = pickBorders({ y: 0 }, man);
    expect(onMap({ start: -30, end: 0 }, p)).toBe(true);
    expect(onMap({ start: 1, end: 14 }, p)).toBe(false);
    expect(onMap({ name: 'France' }, pickBorders({ y: 2020 }, man))).toBe(true);
  });
});

import { nameAt, nameList, labelsOn } from '../src/names';
describe('period names', () => {
  const p = { start: '1886-01-01', country_name: 'Germany (Prussia)', n0: 'Germany', f1: '1914-01-01', n1: 'German Empire' };
  it('picks the name in force on the day', () => {
    expect(nameAt(p, '1900-05-05')).toBe('Germany');
    expect(nameAt(p, '1914-01-01')).toBe('German Empire');
    expect(nameAt({ country_name: 'Mali' }, '1990-01-01')).toBe('Mali');
    expect(nameList(p)).toEqual([['1886-01-01', 'Germany'], ['1914-01-01', 'German Empire']]);
  });
  it('labels each name once per day, at the largest territory', () => {
    const pt = (props: any) => ({ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [0, 0] }, properties: props });
    const fc = { type: 'FeatureCollection' as const, features: [
      pt({ start: '1900-01-01', end: '1950-01-01', area: 5, n0: 'French West Africa', country_name: 'Senegal' }),
      pt({ start: '1900-01-01', end: '1950-01-01', area: 9, n0: 'French West Africa', country_name: 'Mali' }),
      pt({ start: '1960-01-01', end: '2019-12-31', area: 9, n0: 'Mali', country_name: 'Mali' }),
    ] };
    const l = labelsOn(fc, '1914-01-01');
    expect(l.features.length).toBe(1);
    expect(l.features[0].properties!.country_name).toBe('Mali');
    expect(labelsOn(fc, '1970-01-01').features.map((f) => f.properties!._name)).toEqual(['Mali']);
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
  it('ranks prefix before word-start and folds accents', () => {
    expect(search(rows, 'roman').map((r) => r.name)).toEqual(['Roman Empire', 'Holy Roman Empire']);
    expect(search(rows, 'cote')[0].name).toBe('Côte d’Ivoire');
  });
  it('gives the first date and a span', () => {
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
  it('tier B: features that start after the old day', () => {
    expect(changedFeatures(all, B('1990-10-02'), all, B('1990-10-03')).map((x) => x.id)).toEqual([2]);
    expect(changedFeatures(all, B('1990-10-03'), all, B('1990-10-02')).map((x) => x.id)).toEqual([1]);
  });
  it('tier B: from the last day of a year to the first of the next', () => {
    const turn = fc(f(1, { start: '1959-01-03', end: '1959-12-31' }), f(2, { start: '1960-01-01', end: '2019-12-31' }));
    expect(changedFeatures(turn, B('1959-12-31'), turn, B('1960-01-01')).map((x) => x.id)).toEqual([2]);
    expect(changedFeatures(turn, B('1960-01-01'), turn, B('1959-12-31')).map((x) => x.id)).toEqual([1]);
  });
  it('tier B: a change long after the last one is outlined when stepping to it', () => {
    expect(changedFeatures(all, B('1950-01-01'), all, B('1990-10-03')).map((x) => x.id)).toEqual([]);
    expect(changedFeatures(all, B('1950-01-01'), all, B('1990-10-03'), true).map((x) => x.id)).toEqual([2]);
  });
  it('ignores big jumps and different tiers', () => {
    expect(changedFeatures(all, B('1900-01-01'), all, B('1990-10-03'))).toEqual([]);
    expect(changedFeatures(all, { tier: 'A', file: 'a', year: 1800, snapshotYear: 1800 }, all, B('1990-10-03'))).toEqual([]);
  });
  it('tier A by year: states with new borders, for one step or a jump to the next change', () => {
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
  });
  it('tier A before the first states: names new in the snapshot', () => {
    const A = (y: number) => ({ tier: 'A' as const, file: String(y), snapshotYear: y, year: y });
    const old = fc(f(1, { NAME: 'Rome' }));
    const nu = fc(f(1, { NAME: 'Rome' }), f(2, { NAME: 'Goths' }));
    expect(changedFeatures(old, A(100), nu, A(200)).map((x) => x.id)).toEqual([2]);
  });
});

import type { Feature, FeatureCollection } from 'geojson';
import { MAX_SIDE, buildMesh, choose, dateNumber } from '../src/mesh';
describe('shapes for quick dates', () => {
  const square = (x: number, y: number, size: number, properties: object): Feature =>
    ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]] } });
  const file: FeatureCollection = { type: 'FeatureCollection', features: [
    square(0, 0, 5, { start: 1, end: 10, _c: '#ff0000' }), square(10, 0, 5, { start: 5, end: 20, _c: '#00ff00' }),
    square(0, 0, 60, { start: 1, end: 20, _c: '#0000ff', snap: 1 }),
  ] };
  const mesh = buildMesh(file);
  const area = (list: Uint32Array, n: number) => {
    let sum = 0;
    const [x, y] = [(i: number) => mesh.points[2 * list[i]], (i: number) => mesh.points[2 * list[i] + 1]];
    for (let i = 0; i < n; i += 3) sum += Math.abs((x(i + 1) - x(i)) * (y(i + 2) - y(i)) - (x(i + 2) - x(i)) * (y(i + 1) - y(i))) / 2;
    return sum;
  };
  it('picks the shapes of a date, peoples first', () => {
    const to = new Uint32Array(mesh.triangles.length);
    expect(mesh.states).toBe(1);
    const count = (now: number) => choose(mesh, now, mesh.triangles, mesh.trianglesAt, to, mesh.states) / 3;
    expect([0, 1, 5, 10, 11, 20, 21].map(count)).toEqual([0, 2, 4, 4, 2, 2, 0]);
  });
  it('cuts large shapes into pieces that bend with the globe, without losing land', () => {
    const n = mesh.trianglesAt[1];
    expect(n / 3).toBeGreaterThan(30);
    const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
    expect(area(mesh.triangles, n)).toBeCloseTo((60 / 360) * y(60), 5);
    for (const list of [mesh.triangles.subarray(0, n), mesh.lines])
      for (let i = 0; i + 1 < list.length; i += 2) if (list === mesh.lines) {
        const [a, b] = [list[i] * 2, list[i + 1] * 2];
        expect(Math.hypot(mesh.points[a] - mesh.points[b], mesh.points[a + 1] - mesh.points[b + 1])).toBeLessThanOrEqual(MAX_SIDE + 1e-6);
      }
  });
  it('cuts a triangle with two equally long sides', () => {
    const tall = (lon: number) => ({ type: 'Feature', properties: { _c: '#000000' }, geometry: { type: 'Polygon', coordinates: [[[lon, -40], [lon + 10, 40], [lon - 10, 40], [lon, -40]]] } }) as Feature;
    expect(buildMesh({ type: 'FeatureCollection', features: [tall(0), tall(50)] }).trianglesAt[2]).toBeGreaterThan(30);
  });
  it('puts days in order', () => {
    expect(dateNumber('1990-10-03')).toBeGreaterThan(dateNumber('1990-10-02'));
    expect(dateNumber('1991-01-01')).toBeGreaterThan(dateNumber('1990-12-31'));
    expect(dateNumber(-499)).toBe(-499);
  });
});

import { rulerLines, atYear } from '../src/rulers';
describe('rulers', () => {
  const data = {
    h: [[-27, 14, 'Augustus'], [14, 37, 'Tiberius'], [-27, null, 'Emperor (generic)']] as [number | null, number | null, string][],
    c: [[null, null, 'Rome']] as [number | null, number | null, string][],
  };
  it('picks the most specific ruler for a year', () => {
    expect(atYear(data.h, 20)[0][2]).toBe('Tiberius');
    expect(atYear(data.h, -100)).toEqual([]);
  });
  it('builds card lines with labels', () => {
    const l = rulerLines(data, 20);
    expect(l[0].label).toBe('Rulers');
    expect(l[0].text).toContain('Tiberius (AD 14–AD 37)');
    expect(l[1]).toEqual({ label: 'Capital', text: 'Rome' });
    expect(rulerLines(undefined, 20)).toEqual([]);
  });
});
