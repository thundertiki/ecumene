import { describe, expect, it } from 'vitest';
import { FPS, HOLD, clipCredit, clipDates, clipLabel, momentDate } from '../src/clip';
import { ordinal } from '../src/dates';

const today = { y: 2027, m: 1, d: 1 };

describe('a video', () => {
  it('goes forward from the first date to exactly the last', () => {
    for (const [from, to] of [[{ y: -299999 }, today], [{ y: 1200 }, { y: 1300 }], [{ y: 1914, m: 7, d: 28 }, { y: 1918, m: 11, d: 11 }], [{ y: 1880 }, { y: 1890, m: 1, d: 1 }]]) {
      const dates = clipDates(from, to, 10, today);
      expect(dates.length).toBe((10 + HOLD) * FPS);
      expect(dates[0]).toEqual(from);
      expect(dates.at(-1)).toEqual(to);
      for (let i = 1; i < dates.length; i++) expect(ordinal(dates[i])).toBeGreaterThanOrEqual(ordinal(dates[i - 1]));
      expect(dates.every((h) => h.y < 1886 || h.d)).toBe(true);
    }
    expect(momentDate(2000)).toEqual({ y: 2000, m: 1, d: 1 });
    expect(clipLabel({ y: 1914, m: 8, d: 4 }, { y: 1914, m: 7, d: 28 }, { y: 1918, m: 11, d: 11 })).toBe('Aug 1914');
  });
  it('credits what it shows, and is under the terms of CShapes only when that is in it', () => {
    const of = (a: number, b: number) => clipCredit({ y: a }, { y: b }).join('\n');
    expect(of(1000, 1500)).toMatch(/Cliopatria.*historical-basemaps/);
    expect(of(1000, 1500)).not.toMatch(/CShapes|commercial/);
    expect(of(1800, 1900)).toMatch(/Cliopatria.*CShapes 2.0 \(CC BY-NC-SA 4.0\)[^]*not for commercial/);
    expect(of(1900, 2024)).toMatch(/CShapes.*Natural Earth/);
    expect(of(-9000, -5000)).not.toMatch(/Cliopatria/);
  });
});
