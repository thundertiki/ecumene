// The quiz: its questions against the border files the app draws (they go stale when borders are built again), and its rounds.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { readLayers } from '../src/border-file';
import { onMap, pickBorders } from '../src/borders';
import { covers } from '../src/globe-shapes';
import { nameAt } from '../src/names';
import { ROUND, eraOf, howLong, resultText, roundFor, whyNot } from '../src/quiz';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf-8'));
const all = read('quiz.json');
const manifest = read('borders/index.json');
const files = new Map();
const layers = (file, tier) => {
  if (!files.has(file)) files.set(file, readLayers(read(`borders/${file}`), tier));
  return files.get(file);
};

describe('quiz questions', () => {
  it('have one right answer on the map, and three or more wrong ones', () => {
    for (const q of all) {
      const pick = pickBorders(q.y < 1886 ? { y: q.y } : { y: q.y, m: 7, d: 1 }, manifest);
      const on = layers(pick.file, pick.tier).borders.features.filter((f) => onMap(f.properties, pick));
      const here = on.filter((f) => f.properties.snap === undefined && covers(f.geometry, q.at)).map((f) => f.properties);
      const what = `${q.city} ${q.y}`;
      expect(here.length, what).toBe(1);
      if (pick.tier === 'A') expect(here[0].NAME, what).toBe(q.a);
      else {
        const owner = on.find((f) => String(f.properties.gwcode) === String(here[0].status === 'colony' ? here[0].owner : here[0].gwcode));
        expect(nameAt(owner.properties, pick.iso), what).toBe(q.a);
      }
      const names = [q.a, ...q.others.map((o) => o.name)];
      expect(new Set(names).size, what).toBe(names.length);
      expect(q.others.length, what).toBeGreaterThanOrEqual(3);
      for (const o of q.others) expect(whyNot(q, o.name), what).toMatch(/\d/);
      expect(q.fact || q.y >= 1886, what).toBeTruthy();
      expect(howLong(q), what).toBeTruthy();
    }
  });
});

describe('a round', () => {
  it('is the same for everyone on a day and goes through history once, and another on the next', () => {
    expect(roundFor(all, '2026-12-28')).toEqual(roundFor(all, '2026-12-28'));
    expect(roundFor(all, '2026-12-28')).not.toEqual(roundFor(all, '2026-12-29'));
    for (let i = 0; i < 200; i++) {
      const round = roundFor(all, `seed ${i}`);
      expect(round.map((r) => eraOf(r.q.y))).toEqual([0, 1, 2, 3, 4]);
      expect(new Set(round.map((r) => r.q.a)).size).toBe(ROUND);
      for (const { q, options } of round) {
        expect(new Set(options).size).toBe(4);
        expect(options).toContain(q.a);
      }
    }
  });
  it('is shared without telling the answers', () => {
    const round = roundFor(all, '2026-12-28');
    const text = resultText(round, round.map((r, i) => (i ? r.q.a : 'x')), 'December 28, 2026');
    expect(text).toContain('🟥🟩🟩🟩🟩 4 of 5');
    for (const { q, options } of round) for (const told of [q.city, ...options]) expect(text).not.toContain(told);
  });
});
