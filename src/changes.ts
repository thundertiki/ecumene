// Which polities changed between two dates, so the map can briefly outline them.
import type { Feature, FeatureCollection } from 'geojson';
import type { Pick } from './borders';

/** Most polities worth outlining at once; more than this is a big jump, not "what changed". */
export const MAX_CHANGED = 12;
/** Tier B only: dates further apart than this are a jump, not a step. */
export const MAX_DAYS = 400;

/**
 * Features in `next` (shown for `to`) that were not there at `from`. `far`: also when the two dates are far apart, for a
 * step from one change to the next.
 * Tier B: alive on `to.iso` but not on `from.iso` (a border change makes a new feature with a new start day), up to
 * MAX_DAYS apart. Tier A: the same by year, states only, largest change of area first and however many there are, up to
 * a year apart; before the first states, names absent from the previous snapshot. Different tiers: nothing.
 */
export function changedFeatures(
  prev: FeatureCollection | null,
  from: Pick,
  next: FeatureCollection | null,
  to: Pick,
  far = false
): Feature[] {
  if (!prev || !next || from.tier !== to.tier || from.tier === 'C') return [];
  let out: Feature[];
  if (to.tier === 'B') {
    const [a, b] = [from.iso!, to.iso!];
    if (a === b || (!far && Math.abs(Date.parse(b) - Date.parse(a)) > MAX_DAYS * 864e5)) return [];
    out = next.features.filter((f) => {
      const p = f.properties!;
      return p.start <= b && p.end >= b && !(p.start <= a && p.end >= a);
    });
  } else if (from.at !== undefined && to.at !== undefined) {
    const [a, b] = [from.at, to.at];
    if (a === b || (!far && Math.abs(b - a) > 1)) return [];
    const alive = (all: FeatureCollection, y: number) => all.features.filter(({ properties: p }) => p!.snap === undefined && p!.start <= y && p!.end >= y);
    // How much land each state had before. Many are redrawn in the same year: the largest changes come first, and a
    // shape that is only traced a little differently is none.
    const was = new Map(alive(prev, a).map((f) => [f.properties!.NAME, f.properties!.area as number]));
    const by = (f: Feature) => Math.abs(f.properties!.area - (was.get(f.properties!.NAME) ?? 0));
    return alive(next, b)
      .filter((f) => !(f.properties!.start <= a && f.properties!.end >= a) && by(f) > f.properties!.area / 100)
      .sort((x, y) => by(y) - by(x));
  } else {
    if (prev === next || from.snapshotYear === to.snapshotYear) return [];
    const before = new Set(prev.features.map((f) => f.properties!.NAME));
    out = next.features.filter((f) => !before.has(f.properties!.NAME));
  }
  return out.length <= MAX_CHANGED ? out : [];
}
