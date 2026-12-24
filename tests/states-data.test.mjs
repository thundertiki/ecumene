// Checks the generated borders before 1886 (pipeline/states.mjs): dates, files, articles and where old names lead.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf-8'));
const { states, tierA } = read('borders/index.json');
const files = states.files.map((f) => ({ ...f, shapes: read(`borders/${f.file}`).objects.borders.geometries.map((g) => g.properties) }));
const on = (y) => files.find((f) => y <= f.to).shapes.filter((p) => p.s <= y && p.e >= y);
const names = (y, people = false) => new Set(on(y).filter((p) => people === (p.snap !== undefined)).map((p) => p.n));
const presence = read('presence.json');

describe('borders before 1886', () => {
  it('cover every year once, from the first states to the end of 1885', () => {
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
