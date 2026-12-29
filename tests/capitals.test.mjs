import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capitalSpans } from '../src/capitals';
import { ordinal, parseDate } from '../src/dates';
import { openingFor } from '../src/opening-day';
import { readEvents } from '../pipeline/parts.mjs';

const read = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const capitals = read('capitals');
/** Names of the capitals shown on a date. */
const on = (date) => {
  const at = ordinal(parseDate(date));
  return capitals.flatMap((r) => capitalSpans(r).filter((s) => s.from <= at && at <= s.to).map((s) => s.name));
};

describe('capitals', () => {
  it('have the name of the time, to the end of a year without a known day', () => {
    expect(on('1500')).toEqual(expect.arrayContaining(['Constantinople', 'Tenochtitlan', 'Lisbon']));
    expect(on('1914-08-31')).toContain('Saint Petersburg');
    expect(on('1914-09-01')).toContain('Petrograd');
    expect(on('1914-09-01')).not.toContain('Saint Petersburg');
    expect(on('1990-10-02')).toEqual(expect.arrayContaining(['East Berlin', 'Bonn']));
    expect(on('1990-10-03')).not.toContain('Bonn');
    expect(on('300 BC')).toContain('Alexandria');
    const spans = capitalSpans([0, 0, 1, 'X', [[100, 200, 'Old', 'A'], [200, 300, 'New', 'B'], [400, null, 'New', 'C']]]);
    expect(spans.map((s) => [s.from, s.to])).toEqual([[1000101, 2000100], [2000101, 3001231], [4000101, 99999999]]);
  });
  it('are each in one place under one name at a time, with a start before the end', () => {
    for (const r of capitals) {
      expect(Math.abs(r[0]) <= 180 && Math.abs(r[1]) <= 90 && r[2] >= 1, r[3]).toBe(true);
      const spans = capitalSpans(r);
      spans.forEach((s, i) => expect(s.from <= s.to && (!i || spans[i - 1].to < s.from), `${r[3]} ${s.name}`).toBe(true));
    }
  });
});

describe('the opening date', () => {
  const days = read('today');
  it('is there for every day of the year, from the events or the borders, on that day', () => {
    for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2025, 0, 1); t += 86400000) {
      const [m, d] = [new Date(t).getUTCMonth() + 1, new Date(t).getUTCDate()];
      const o = openingFor(days, { y: 2026, m, d });
      expect(o && [o.date.m, o.date.d], `${m}-${d}`).toEqual([m, d]);
      expect(o.label && o.at.every(Number.isFinite) && o.key).toBeTruthy();
    }
    const articles = new Set(readEvents().map((e) => e[6]));
    const codes = new Set(read('borders/b/cshapes').objects.borders.geometries.map((g) => `${g.properties.gwcode} ${g.properties.start}`));
    for (const [date, kind, , , , key] of Object.values(days)) {
      expect(kind === 'event' ? articles.has(key) : key.split(',').every((k) => codes.has(`${k} ${date}`)), key).toBe(true);
    }
  });
});
