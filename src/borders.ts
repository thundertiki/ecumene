// Picks which border dataset (tier) and file covers a date, and the CShapes date filter.
import { HDate, isoDay, ordinal, yearLabel } from './dates';

export interface Manifest {
  /** Snapshots from before the first states, each shown on its own. */
  tierA: { year: number; file: string }[];
  /** Before 1886: states year by year and, under them, the peoples of a snapshot or of older ones. All years astronomical. */
  states: {
    from: number;
    /** The first year with a state: before it, peoples and cultures only. */
    first: number;
    files: { from: number; to: number; file: string }[];
    /** Every year in which something on the map changes. */
    changes: number[];
    /** The snapshots the peoples come from. */
    snapshots: number[];
  };
  /** `changes`: every day on which a border changes. */
  tierB: { start: string; end: string; file: string; changes: string[] };
  tierC: { file: string };
}

export type Tier = 'A' | 'B' | 'C';

export interface Pick {
  tier: Tier;
  file: string;
  /** For tier A: the snapshot shown (from `states.from` on: the latest one the peoples come from). */
  snapshotYear?: number;
  /** For tier A from `states.from` on: the year to filter features by start/end. */
  at?: number;
  /** Has the date any states? Only false before the first. */
  states?: boolean;
  /** For tier B: ISO day to filter features by start/end. */
  iso?: string;
  /** The chosen date's year (astronomical), for period-correct articles. */
  year: number;
}

const isoOrdinal = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return ordinal({ y, m, d });
};

export function pickBorders(h: HDate, man: Manifest): Pick {
  const o = ordinal(h);
  if (o < isoOrdinal(man.tierB.start)) {
    const { states } = man;
    if (h.y >= states.from) {
      const { file } = states.files.find((f) => h.y <= f.to)!;
      return { tier: 'A', file, at: h.y, states: h.y >= states.first, snapshotYear: states.snapshots.filter((y) => y <= h.y).pop(), year: h.y };
    }
    // Latest snapshot at or before the date; earliest one if the date predates them all.
    const slices = man.tierA;
    let s = slices[0];
    for (const x of slices) if (x.year <= h.y) s = x;
    return { tier: 'A', file: s.file, snapshotYear: s.year, year: h.y };
  }
  if (o <= isoOrdinal(man.tierB.end)) return { tier: 'B', file: man.tierB.file, iso: isoDay(h), year: h.y };
  return { tier: 'C', file: man.tierC.file, year: h.y };
}

/** Is a feature on the map on the picked date? Files that cover many dates give each feature a `start` and an `end`. */
export function onMap(p: Record<string, any>, pick: Pick): boolean {
  const now = pick.iso ?? pick.at;
  return now === undefined || (p.start <= now && p.end >= now);
}

/** How exact the borders on show are, in words. */
export function precisionText(p: Pick, date: HDate): string {
  if (p.at !== undefined && !p.states) return `Peoples and cultures, ${yearLabel(p.at)} · rough areas`;
  if (p.at !== undefined) return `Borders in ${yearLabel(p.at)} · peoples c. ${yearLabel(p.snapshotYear!)} or earlier`;
  if (p.tier === 'A') {
    if (date.y < -9999) {
      const ago = Math.round((1950 - date.y) / 1000) * 1000;
      // Before the oldest snapshot the map is that snapshot (species ranges c. 125,000 years ago).
      const map = date.y < p.snapshotYear! ? ` · map from ${yearLabel(p.snapshotYear!)}` : '';
      return `c. ${ago.toLocaleString('en-US')} years ago · speculative${map}`;
    }
    return `Borders as of c. ${yearLabel(p.snapshotYear!)} (snapshot)`;
  }
  if (p.tier === 'B') return 'Borders on this day';
  return 'Present-day borders';
}
