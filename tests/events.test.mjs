import { describe, expect, it } from 'vitest';
import { eventsAround } from '../src/events';
import { readEvents } from '../pipeline/parts.mjs';

const row = (label, lon, lat, t, weight, type = 'battle') => [lon, lat, t, label, type, '', label, '', weight];
const names = (rows) => rows.map((r) => r[3]);
const all = readEvents();

describe('events around a date', () => {
  it('come best known first, within the years shown', () => {
    const rows = [row('small', 0, 0, 1914.5, 3), row('big', 0, 0, 1915, 90), row('later', 0, 0, 1917, 99)];
    expect(names(eventsAround(rows, { y: 1914, m: 7, d: 28 }))).toEqual(['big', 'small']);
  });
});

describe('the real events', () => {
  it('all have a weight', () => {
    expect(all.filter((e) => !(e[8] >= 1)).length).toBe(0);
  });
});
