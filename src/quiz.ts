// The quiz "Who ruled here?": its questions (public/data/quiz.json, made by pipeline/quiz.mjs, which leaves out the unfair
// ones), how a round is drawn from them, and what an answer says. The page: quiz-control.ts.
import { yearLabel } from './dates';

/** A wrong answer: it ruled the place in other years, or its nearest land lay so far away. */
export type Other = { name: string } & ({ from: number; to: number } | { km: number; wind: string });

export interface Question {
  /** Astronomical year. */
  y: number;
  at: [number, number];
  /** The city there now, and its country. */
  city: string;
  land: string;
  /** The answer. */
  a: string;
  /** The years the map has it here; null: from before the first or past the last year of this kind of map. */
  from: number | null;
  to: number | null;
  /** The answer ruled it as this colony. */
  colony?: string;
  /** Wikipedia article of the answer (or of the colony), and its first sentence. None when it is about a country of today. */
  title?: string;
  fact?: string;
  others: Other[];
}

/** A question as asked: four names in the order they are shown. */
export interface Asked { q: Question; options: string[] }

export const ROUND = 5;
/** The first year of each stretch of history. A round has one question from each, so it travels through time. */
export const ERAS = [-Infinity, 1, 1000, 1500, 1886];
export const eraOf = (y: number) => ERAS.filter((from) => from <= y).length - 1;

/** Random numbers that are the same for the same text (mulberry32 over an FNV hash). */
export function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The same seed gives the same round: today's date gives everyone the same one, without a server, and a link carries it. */
export function roundFor(all: Question[], seed: string): Asked[] {
  const random = seeded(seed);
  const round: Asked[] = [];
  for (let era = 0; era < ROUND; era++) {
    const fits = shuffled(all.filter((q) => eraOf(q.y) === era), random);
    // No state or country of today twice in a round.
    const q = fits.find((x) => !round.some((r) => r.q.a === x.a || r.q.land === x.land)) ?? fits[0];
    if (!q) continue;
    round.push({ q, options: shuffled([q.a, ...shuffled(q.others, random).slice(0, 3).map((o) => o.name)], random) });
  }
  return round;
}

/** A seed for another round, with none of these questions as far as a few tries find one. */
export function otherSeed(all: Question[], not: Question[]): string {
  let seed = '';
  for (let i = 0; i < 20; i++) {
    seed = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
    if (!roundFor(all, seed).some((r) => not.includes(r.q))) break;
  }
  return seed;
}

/** What a shared result says: the score and how each question went, no names or places. */
export function resultText(round: Asked[], picked: (string | undefined)[], day?: string): string {
  const right = round.map((r, i) => picked[i] === r.q.a);
  return `Ecumene quiz: who ruled here?${day ? ` ${day}` : ''}\n${right.map((r) => (r ? '🟩' : '🟥')).join('')} ${right.filter(Boolean).length} of ${round.length}\nSame questions:`;
}

/** Why a wrong answer was wrong, from the map. */
export function whyNot(q: Question, name: string): string {
  const o = q.others.find((x) => x.name === name);
  if (!o) return '';
  if ('km' in o) return `In ${yearLabel(q.y)} its nearest land was about ${o.km.toLocaleString('en-US')} km to the ${o.wind}.`;
  return `It ruled here ${o.from > q.y ? 'later' : 'earlier'}: ${yearLabel(o.from)} to ${yearLabel(o.to)}.`;
}

/** Since when and until when the answer ruled the place, as the map has it. */
export function howLong(q: Question): string {
  const colony = q.colony ? `Its colony here was called ${q.colony}. ` : '';
  const { from, to } = q;
  if (from !== null && to !== null) return `${colony}On this map it ruled here from ${yearLabel(from)} to ${yearLabel(to)}.`;
  if (to !== null) return `${colony}On this map it ruled here until ${yearLabel(to)}.`;
  return from !== null ? `${colony}On this map it ruled here from ${yearLabel(from)} on.` : colony.trim();
}

/** What a device remembers: the best round, and the last daily round played. */
export interface Kept { best: number; day?: string; score?: number }
const KEY = 'hg-quiz';
export function readKept(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { best: Number(k.best) || 0, day: k.day, score: k.score };
  } catch {
    return { best: 0 };
  }
}
export function keep(k: Kept) {
  try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* storage unavailable */ }
}
