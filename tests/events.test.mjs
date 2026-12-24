import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_FROM, eventsAround, showFrom, stepFor } from '../src/events';

const row = (label, lon, lat, t, weight, type = 'battle') => [lon, lat, t, label, type, '', label, '', weight];
const names = (rows) => rows.map((r) => r[3]);
const all = JSON.parse(readFileSync('public/data/events.json', 'utf8'));

describe('events around a date', () => {
  it('come best known first, within the years shown', () => {
    const rows = [row('small', 0, 0, 1914.5, 3), row('big', 0, 0, 1915, 90), row('later', 0, 0, 1917, 99)];
    expect(names(eventsAround(rows, { y: 1914, m: 7, d: 28 }))).toEqual(['big', 'small']);
  });
  it('rank a city below a battle that is nearly as well known', () => {
    const rows = [row('city', 0, 0, 1914, 120, 'city'), row('battle', 0, 0, 1914, 40)];
    expect(names(eventsAround(rows, { y: 1914 }))).toEqual(['battle', 'city']);
  });
});

describe('the zoom an event shows from', () => {
  it('keeps neighbours apart until all show', () => {
    const [verdun, somme, tokyo] = showFrom([row('Verdun', 5.4, 49.2, 1916, 90), row('Somme', 2.7, 50, 1916, 80), row('Tokyo', 139, 35, 1916, 5)]);
    expect([verdun, tokyo]).toEqual([1, 1]);
    expect(somme).toBeGreaterThan(3);
    expect(showFrom([row('a', 5, 49, 1916, 9), row('b', 5, 49, 1916, 8)])[1]).toBe(ALL_FROM); // the same place
  });
  it('holds on a little when the map zooms out, as opening a card does', () => {
    expect(stepFor(3.1)).toBe(3);
    expect(stepFor(2.8, 3)).toBe(3);
    expect(stepFor(2.6, 3)).toBe(2.5);
    expect(stepFor(9)).toBe(ALL_FROM);
  });
});

describe('the real events', () => {
  it('all have a weight', () => {
    expect(all.filter((e) => !(e[8] >= 1)).length).toBe(0);
  });
  it('are a handful from far away in 1914, and all there close up', () => {
    const ranked = eventsAround(all, { y: 1914, m: 7, d: 28 });
    const from = showFrom(ranked);
    const at = (zoom) => names(ranked.filter((_, i) => from[i] <= zoom));
    expect(at(1.5).length).toBeLessThanOrEqual(12);
    expect(at(1.5).length).toBeGreaterThanOrEqual(6);
    expect(at(ALL_FROM).length).toBe(ranked.length);
    expect(ranked.length).toBeGreaterThan(100);
  });
});
