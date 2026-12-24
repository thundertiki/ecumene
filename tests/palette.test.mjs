import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assignInks, touchingKeys, INKS } from '../src/palette';

const touch = (pairs) => {
  const m = new Map();
  for (const [a, b] of [...pairs, ...pairs.map(([a, b]) => [b, a])]) (m.get(a) ?? m.set(a, new Set()).get(a)).add(b);
  return m;
};

describe('palette', () => {
  it('gives neighbours different inks and is stable', () => {
    const near = touch([['A', 'B'], ['B', 'C'], ['A', 'C'], ['C', 'D']]);
    const a = assignInks(['A', 'B', 'C', 'D'], near);
    expect(new Set([a.get('A'), a.get('B'), a.get('C')]).size).toBe(3);
    expect(assignInks(['D', 'C', 'B', 'A'], near)).toEqual(a);
  });

  it('keeps a great power in the same ink before and after 1886', () => {
    expect(assignInks(['200'], new Map()).get('200')).toBe(assignInks(['United Kingdom'], new Map()).get('United Kingdom'));
  });

  it.each(['a/1400.json', 'a/1815.json', 'b/cshapes.json'])('%s: countries that touch differ', (file) => {
    const topo = JSON.parse(readFileSync(`public/data/borders/${file}`, 'utf-8'));
    const keyOf = (p) => String(file[0] === 'a' ? p.SUBJECTO || p.NAME : p.status === 'independent' ? p.gwcode : p.owner ?? p.gwcode);
    const near = touchingKeys(topo, keyOf);
    const inks = assignInks(topo.objects.borders.geometries.map((g) => keyOf(g.properties ?? {})), near);
    const clashes = [...near].flatMap(([a, set]) => [...set].filter((b) => a < b && inks.get(a) === inks.get(b)).map((b) => `${a}/${b}`));
    expect([...inks.values()].every((c) => INKS.includes(c))).toBe(true);
    expect(clashes).toEqual([]);
  });
});
