// Checks the generated borders before 1886 (pipeline/states.mjs): dates, files, articles and where old names lead.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { covers } from '../src/globe-shapes';
import { CELLS, cellsOf, rowOf, weight } from '../pipeline/raster.mjs';

const text = (f) => readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf-8');
const read = (f) => JSON.parse(text(f));
const { states, tierA } = read('borders/index.json');
const files = states.files.map((f) => ({ ...f, shapes: read(`borders/${f.file}`).objects.borders.geometries.map((g) => g.properties) }));
const on = (y) => files.find((f) => y <= f.to).shapes.filter((p) => p.s <= y && p.e >= y);
const names = (y, people = false) => new Set(on(y).filter((p) => people === (p.snap !== undefined)).map((p) => p.n));
const presence = read('presence.json');

describe('borders before 1886', () => {
  it('cover every year once, from 10,000 BC to the end of 1885', () => {
    expect(files[0].from).toBe(states.from);
    expect(files.at(-1).to).toBe(1885);
    files.slice(1).forEach((f, i) => expect(f.from).toBe(files[i].to + 1));
    for (const a of tierA) expect(a.year).toBeLessThan(states.from);
  });
  it('have the states of the year, with years BC counted without a year 0', () => {
    expect(names(-30)).toContain('Roman Empire'); // from 31 BC
    expect(names(-31)).toContain('Roman Republic');
    expect(names(0)).toContain('Han Dynasty');
    for (const n of ['Abbasid Caliphate', 'Tang Dynasty', 'Umayyad Caliphate']) expect(names(750)).toContain(n);
    for (const n of ['Mongol Empire', 'Southern Song', 'Holy Roman Empire']) expect(names(1250)).toContain(n);
    for (const n of ['Qing Dynasty', 'Tsardom of Russia', 'Ottoman Empire']) expect(names(1650)).toContain(n);
    for (const n of ['Russian Empire', 'United States of America', 'Austrian Empire']) expect(names(1860)).toContain(n);
  });
  it('show peoples in the gaps, and no empire twice', () => {
    expect(names(750, true)).toContain('Khoisan');
    expect(names(1650, true)).toContain('Cree');
    for (const { shapes } of files) for (const p of shapes) expect(p.n).not.toMatch(/^\(|^\s*$/);
    for (const y of [-499, 100, 750, 1250, 1492, 1650, 1860]) {
      const both = [...names(y)].filter((n) => names(y, true).has(n));
      expect(both, String(y)).toEqual([]);
    }
  });
  it('leave no one without a place, and name nobody outside their years', () => {
    for (const { shapes } of files) for (const p of shapes) {
      const places = Array.isArray(p.at[0]) ? p.at : [[p.s, ...p.at]];
      expect(places[0][0], p.n).toBe(p.s);
      for (const [from, ...at] of places) {
        expect(from >= p.s && from <= p.e, `${p.n} ${from}`).toBe(true);
        if (at.length) expect(at.every(Number.isFinite), p.n).toBe(true);
      }
    }
  });
  it('borrow peoples from older maps, never states or colonies, and further back than 400 years only by name', () => {
    const peoples = new Set(text('../../pipeline/peoples.txt').split('\n'));
    const { rename, reach, early } = read('../../pipeline/state-overrides.json');
    const was = (n) => [n, ...Object.keys(rename).filter((k) => rename[k].some(([, , to]) => to === n))];
    for (const { shapes } of files) for (const p of shapes) if (p.old && !p.drawn) {
      expect(was(p.n).some((n) => peoples.has(n)), p.n).toBe(true);
      expect(p.s - p.snap, p.n).toBeLessThanOrEqual(Math.max(400, ...was(p.n).map((n) => reach[n] ?? 0)));
      if (p.s < p.snap) expect(p.s, p.n).toBeGreaterThanOrEqual(early[p.n].from);
    }
  });
  const covered = (features) => {
    const grid = new Uint8Array(CELLS);
    for (const f of features) if (f.geometry) for (const c of cellsOf(f.geometry)) grid[c] = 1;
    return grid;
  };
  const shapesOf = (file) => { const topo = read(`borders/${file}`); return feature(topo, topo.objects.borders).features; };
  it('give land Timur only raided back to who held it, and leave him what he governed', () => {
    const cities = { Sarai: [47, 47.2], Astrakhan: [48, 46.4], Delhi: [77.23, 28.61], Ankara: [32.855, 39.929], Aleppo: [37.16, 36.2], Lahore: [74.34, 31.55], Samarkand: [66.976, 39.655], Baghdad: [44.366, 33.315] };
    const holder = (y, at) => shapesOf(files.find((f) => y <= f.to).file).filter(({ geometry, properties: p }) => p.snap === undefined && p.s <= y && p.e >= y && geometry && covers(geometry, at)).map((f) => f.properties.n).join();
    const of = (y) => Object.fromEntries(Object.entries(cities).map(([city, at]) => [city, holder(y, at)]));
    expect(of(1400)).toEqual({ Sarai: 'Golden Horde', Astrakhan: 'Golden Horde', Delhi: 'Tughlaq Dynasty', Ankara: 'Germiyanids', Aleppo: 'Mamluk Sultanate', Lahore: 'Tughlaq Dynasty', Samarkand: 'Timurid Empire', Baghdad: 'Jalayirid Sultanate' });
    expect(of(1402)).toEqual({ Sarai: 'Golden Horde', Astrakhan: 'Golden Horde', Delhi: 'Tughlaq Dynasty', Ankara: 'Germiyanids', Aleppo: 'Mamluk Sultanate', Lahore: 'Timurid Empire', Samarkand: 'Timurid Empire', Baghdad: 'Timurid Empire' });
  });
  it('leave little land empty', () => {
    const land = covered(shapesOf('c/ne.json').filter((f) => f.properties.name !== 'Antarctica'));
    for (const [y, most] of [[-9999, 13], [-7999, 11], [-5999, 6], [-3999, 6], [-2999, 6], [-1999, 6], [-1499, 6], [-999, 6], [-499, 6], [0, 6], [100, 7], [300, 7], [500, 7], [750, 6], [1000, 5], [1250, 6], [1492, 5], [1650, 5], [1783, 5], [1860, 5]]) {
      const grid = covered(shapesOf(files.find((f) => y <= f.to).file).filter(({ properties: p }) => p.s <= y && p.e >= y));
      let all = 0, empty = 0;
      for (let c = 0; c < CELLS; c++) if (land[c]) { all += weight[rowOf(c)]; if (!grid[c]) empty += weight[rowOf(c)]; }
      expect((100 * empty) / all, String(y)).toBeLessThan(most);
    }
  });
  it('have nobody on an island before the marker that says it was settled', () => {
    const settled = read('human.json').sites.filter((s) => s.name.endsWith(' settled'));
    expect(settled.length).toBeGreaterThanOrEqual(4);
    const early = [];
    const look = (file, from) => {
      for (const f of shapesOf(file)) {
        const near = f.geometry && settled.filter((s) => (f.properties.s ?? from) < s.t - 5); // the markers say "c."
        if (!near?.length) continue;
        for (const rings of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
          const [x, y] = [0, 1].map((k) => (Math.min(...rings[0].map((c) => c[k])) + Math.max(...rings[0].map((c) => c[k]))) / 2);
          for (const s of near) if (Math.hypot(x - s.lon, y - s.lat) < 5) early.push(`${s.name}: ${f.properties.n ?? f.properties.NAME} ${f.properties.s ?? from}`);
        }
      }
    };
    for (const a of tierA) look(a.file, a.year);
    for (const f of states.files) look(f.file, f.from);
    expect([...new Set(early)]).toEqual([]);
  });
  it('list every year with a change, once', () => {
    const starts = new Set(files.flatMap((f) => f.shapes.map((p) => p.s)).filter((y) => y > states.from));
    const listed = new Set(states.changes);
    expect(listed.size).toBe(states.changes.length);
    expect([...starts].filter((y) => !listed.has(y))).toEqual([]);
  });
  it('have a timeline for every name', () => {
    for (const { shapes } of files) for (const p of shapes) {
      const [years, last] = presence[p.n];
      expect(years[0], p.n).toBeLessThanOrEqual(p.s);
      expect(last, p.n).toBeGreaterThanOrEqual(p.e);
    }
  });
  it('lead every name in an old link to something on the map that year, or nowhere', () => {
    const old = read('old-names.json');
    expect(Object.keys(old).length).toBeGreaterThan(500);
    const bad = [];
    for (const [name, list] of Object.entries(old)) for (const [y, to] of list) if (to && !on(y).some((p) => p.n === to)) bad.push(`${name} ${y}: ${to}`);
    expect(bad).toEqual([]);
    const at = (name, y) => old[name].filter(([from]) => from <= y).pop()[1];
    expect(at('Manchu Empire', 1650)).toBe('Qing Dynasty');
    expect(at('France', 1700)).toBe('Kingdom of France');
    expect(at('France', 1430)).toBe('Kingdom of France');
  });
});
