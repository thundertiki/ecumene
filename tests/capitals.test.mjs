import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capitalCard, capitalSpans } from '../src/capitals';
import { daysIn, ordinal, parseDate } from '../src/dates';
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
  it('have the name of the time', () => {
    expect(on('1500')).toEqual(expect.arrayContaining(['Constantinople', 'Tenochtitlan', 'Lisbon']));
    expect(on('1914-08-31')).toContain('Saint Petersburg');
    expect(on('1914-09-01')).toContain('Petrograd');
    expect(on('1914-09-01')).not.toContain('Saint Petersburg');
    expect(on('1990-10-02')).toEqual(expect.arrayContaining(['East Berlin', 'Bonn']));
    expect(on('1990-10-03')).not.toContain('Bonn');
    expect(on('300 BC')).toContain('Alexandria');
  });
  it('last to the end of a year without a known day, unless the city goes on under another polity', () => {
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
  it('say on their card what they are called now and what else they were the capital of', () => {
    const row = capitals.find((r) => r[3] === 'Istanbul');
    const card = capitalCard(row, 0);
    expect(card.name).toBe('Constantinople');
    expect(card.meta).toEqual(['Capital · Byzantine Empire · AD 330–1204', 'Now Istanbul']);
    expect(card.text).toContain('Ottoman Empire 1453–1922');
  });
});

describe('the opening date', () => {
  const days = read('today');
  it('exists for every day of the year, on that day', () => {
    for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2025, 0, 1); t += 86400000) {
      const [m, d] = [new Date(t).getUTCMonth() + 1, new Date(t).getUTCDate()];
      const o = openingFor(days, { y: 2026, m, d });
      expect(o && [o.date.m, o.date.d], `${m}-${d}`).toEqual([m, d]);
      expect(o.label && o.at.every(Number.isFinite) && o.key).toBeTruthy();
    }
  });
  it('is one that the events or the borders have', () => {
    const articles = new Set(readEvents().map((e) => e[6]));
    const codes = new Set(read('borders/b/cshapes').objects.borders.geometries.map((g) => `${g.properties.gwcode} ${g.properties.start}`));
    for (const [date, kind, , , , key] of Object.values(days)) {
      expect(kind === 'event' ? articles.has(key) : key.split(',').every((k) => codes.has(`${k} ${date}`)), key).toBe(true);
    }
  });
  it('is left to the default when the file is missing', () => {
    expect(openingFor({}, { y: 2026, m: 1, d: 1 })).toBeUndefined();
  });
});

describe('the day picker', () => {
  it('knows month lengths, and stops at today', () => {
    const today = { y: 2026, m: 12, d: 24 };
    expect([daysIn(1900, 2, today), daysIn(2000, 2, today), daysIn(1914, 7, today), daysIn(2026, 12, today)]).toEqual([28, 29, 31, 24]);
  });
});
