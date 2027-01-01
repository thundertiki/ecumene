// Who has held a spot: every shape of every border file that covers a point, as one list through time. No map here: the
// worker (spot-worker.ts) reads the files and finds the pieces, the page (spot-control.ts) joins and shows them.
import type { FeatureCollection } from 'geojson';
import type { Manifest, Tier } from './borders';
import { type HDate, dayIndex, fromDayIndex, parseDate } from './dates';
import { covers } from './globe-shapes';
import { nameAt, nameList } from './names';
import { MIN_YEAR, yearOf } from './timeline';

/** A stretch of years (`yearOf`; `to` is the first moment after it) in which someone is at the spot on the map. */
export interface Piece {
  name: string;
  /** Whom it belonged to. */
  of?: string;
  from: number;
  to: number;
  /** The date to go to for its start, for `parseDate`. */
  date: string;
  /** A people or culture, whose area is rough; the map shows it only where no state is. */
  people?: true;
}

/** A border file and the years it is shown for, first and last. */
export interface SpotFile { file: string; tier: Tier; from: number; to: number }

export function spotFiles(m: Manifest): SpotFile[] {
  return [
    ...m.tierA.map((s, i) => ({ file: s.file, tier: 'A' as const, from: i ? s.year : MIN_YEAR, to: (m.tierA[i + 1]?.year ?? m.states.from) - 1 })),
    ...m.states.files.map((f) => ({ file: f.file, tier: 'A' as const, from: f.from, to: f.to })),
    { file: m.tierB.file, tier: 'B', from: 1886, to: 2019 },
    { file: m.tierC.file, tier: 'C', from: 2020, to: Infinity },
  ];
}

/** Who is at a point in one file. */
export function piecesAt(borders: FeatureCollection, f: SpotFile, at: [number, number]): Piece[] {
  return borders.features.filter((x) => covers(x.geometry, at)).flatMap((x): Piece[] => {
    const p = x.properties!;
    if (f.tier === 'C') return [{ name: p.name, ...(p.sov && p.sov !== p.name && { of: p.sov }), from: f.from, to: f.to, date: '2020' }];
    if (f.tier === 'A') {
      // Two files can hold the same shape: each answers for its own years.
      const from = Math.max(f.from, p.start ?? f.from);
      const to = Math.min(f.to, p.end ?? f.to) + 1;
      if (from >= to) return [];
      const people = p.start === undefined || p.snap !== undefined;
      return [{ name: p.NAME, ...(p.SUBJECTO && p.SUBJECTO !== p.NAME && { of: p.SUBJECTO }), from, to, date: String(from), ...(people && { people }) }];
    }
    const names = nameList(p);
    return names.map(([from, name], i) => {
      const owner = p.owner && String(p.owner) !== String(p.gwcode)
        ? borders.features.find((o) => String(o.properties!.gwcode) === String(p.owner) && o.properties!.start <= from && o.properties!.end >= from)?.properties
        : undefined;
      const of = owner ? nameAt(owner, from) : undefined;
      const after = names[i + 1] ? parseDate(names[i + 1][0])! : fromDayIndex(dayIndex(parseDate(p.end)!) + 1);
      return { name, ...(of && of !== name && { of }), from: yearOf(parseDate(from)!), to: yearOf(after), date: from };
    });
  });
}

/** One list, oldest first: the same name without a break is one line, and a people gives way to the states over it. */
export function joinPieces(pieces: Piece[]): Piece[] {
  const join = (list: Piece[]) => {
    const out: Piece[] = [];
    for (const p of [...list].sort((a, b) => a.from - b.from || a.to - b.to)) {
      const same = out.find((o) => o.name === p.name && o.of === p.of && o.to >= p.from - 1e-6);
      if (same) same.to = Math.max(same.to, p.to);
      else out.push({ ...p });
    }
    return out;
  };
  const states = join(pieces.filter((p) => !p.people));
  const bare = pieces.filter((p) => p.people).flatMap((p) => {
    let parts = [p];
    for (const s of states) {
      parts = parts.flatMap((x) => (s.to <= x.from || s.from >= x.to ? [x] : [
        ...(s.from > x.from ? [{ ...x, to: s.from }] : []),
        ...(s.to < x.to ? [{ ...x, from: s.to, date: String(Math.ceil(s.to)) }] : []),
      ]));
    }
    return parts;
  });
  return [...states, ...join(bare)].sort((a, b) => a.from - b.from);
}

export const during = (p: Piece, h: HDate) => p.from <= yearOf(h) + 1e-9 && yearOf(h) < p.to - 1e-9;
/** The last year of a piece. */
export const lastYear = (p: Piece) => Math.ceil(p.to - 1e-6) - 1;
