// A subject of Spreads: something that went from place to place (farming, later a plague or a faith), as dated places
// and, if it has one, the front moving over the land. The files: public/data/spreads/, made by pipeline/spreads/.
import { type HDate, yearLabel } from './dates';

export interface SpreadIndexEntry { id: string; title: string; summary: string; from: number; places: number }

export interface Source { short: string; credit: string; title: string; url: string; licence: string; licenceUrl: string; changed: string; note?: string }

/** What only some places have: a text and the paper or article it is from, and whether its name shows from far. */
export interface Extra { note?: string; cite?: string; url?: string; known?: boolean }

/** Source: one of the file's, or empty when `extra` cites its own. Year: astronomical (1 BC = 0). `within`: plus or minus this many years, null when the source does not say. */
export type PlaceRow = [name: string, lon: number, lat: number, year: number, within: number | null, kind: string, source: string, extra?: Extra];

export interface Start { name: string; at: [number, number]; year: number; note: string; cite: string; url: string }

export interface SpreadFile {
  id: string;
  title: string;
  /** What a dot means, and how the line under the date starts. */
  dot: string;
  line: string;
  /** What the coloured land means, in the legend. */
  land?: string;
  /** The first year of the subject, and the one it opens on. */
  from: number;
  opens: number;
  unit: 'year';
  /** A place is new for this many years; the arrows and Play go by steps of `every`. */
  fresh: number;
  every: number;
  kinds: Record<string, string>;
  sources: Record<string, Source>;
  places: PlaceRow[];
  starts: Start[];
  /** The land near a dated place, or under crops: the year it was reached, on a grid. Left out: dots only. */
  front?: {
    km: number; kmPerYear: number;
    /** From year `from` on, land also counts once crops cover `percent` of it. Its dates go by steps of `every` from `fine` on. */
    cropland?: { source: string; from: number; percent: number; fine: number; every: number };
    /** Years a shade of the land stands for. */
    band: number;
    /** Degrees: the grid's first column and row, and its step. */
    west: number; north: number; step: number; width: number; height: number;
    /** 16-bit whole numbers in base64, row after row from the north. */
    years: string;
  };
  /** How common it was in regions, at some years. */
  rated?: {
    what: string; levels: string[]; source: string; years: number[];
    /** Name, and a digit (a place in `levels`) for each year. */
    regions: Record<string, [string, string]>;
    /** The regions on a grid from 180 W, 90 N: region, cells, region, cells... (0: none). */
    step: number; width: number; runs: number[];
  };
}

/** The base64 grid as numbers. */
export function frontYears(f: NonNullable<SpreadFile['front']>): Int16Array {
  const bin = atob(f.years);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

/** The year the land at a point was reached, or next to it when the point's own cell never was. */
export function landYear(f: NonNullable<SpreadFile['front']>, years: Int16Array, at: [number, number], now: number): number | undefined {
  const [x, y] = [Math.round((at[0] - f.west) / f.step), Math.round((f.north - at[1]) / f.step)];
  const cell = (i: number, j: number) => (y + j < 0 || y + j >= f.height ? Infinity : years[(y + j) * f.width + ((x + i + f.width) % f.width)]);
  const own = cell(0, 0);
  if (own <= now) return own;
  const near = Math.min(cell(-1, 0), cell(1, 0), cell(0, -1), cell(0, 1));
  return near <= now ? near : undefined;
}

/** The date by which a year's news is on the map, in steps: "5534 BC" shows at 5500 BC. */
export function stepAfter(year: number, every: number): number {
  return year <= 1 ? 1 - Math.floor((1 - year) / every) * every : Math.ceil(year / every) * every;
}

/** The dates on which something new shows. */
export function spreadStops(f: SpreadFile, today: HDate): HDate[] {
  const crops = f.front?.cropland;
  const step = (y: number) => stepAfter(y, crops && y > crops.fine ? crops.every : f.every);
  const years = new Set([...f.places.map((p) => p[3]), ...f.starts.map((s) => s.year)].map((y) => Math.min(step(y), today.y)));
  if (crops) for (let y = crops.from; y < today.y; y = step(y + 1)) years.add(y);
  if (crops) years.add(today.y);
  return [...years].sort((a, b) => a - b).map((y) => (y === today.y ? today : { y }));
}

/** How many places were reached by a year (`places` is in order of year). */
export function reached(places: PlaceRow[], year: number): number {
  let [lo, hi] = [0, places.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (places[mid][3] <= year) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The line under the date. */
export function spreadLine(f: SpreadFile, year: number): string {
  const n = reached(f.places, year);
  return `${f.line} by ${yearLabel(year)} · ${n.toLocaleString('en-US')} dated ${n === 1 ? 'place' : 'places'}`;
}

export function km(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180;
  const c = Math.sin(a[1] * r) * Math.sin(b[1] * r) + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.cos((a[0] - b[0]) * r);
  return 6371 * Math.acos(Math.max(-1, Math.min(1, c)));
}

/** The dated place nearest to a point among those reached by a year. */
export function nearestPlace(f: SpreadFile, at: [number, number], year: number): { place: PlaceRow; km: number } | undefined {
  let best: { place: PlaceRow; km: number } | undefined;
  for (const place of f.places) {
    if (place[3] > year) break;
    const far = km(at, [place[1], place[2]]);
    if (!best || far < best.km) best = { place, km: far };
  }
  return best;
}

/** The region at a point, or the nearest one within three cells (a tap on a coast). Undefined at sea. */
export function regionAt(rated: NonNullable<SpreadFile['rated']>, at: [number, number]): [name: string, levels: string] | undefined {
  const { step, width, runs } = rated;
  const [x, y] = [Math.floor((at[0] + 180) / step), Math.floor((90 - at[1]) / step)];
  let best: { id: number; far: number } | undefined;
  let cell = 0;
  for (let i = 0; i < runs.length; i += 2) {
    const [id, n] = [runs[i], runs[i + 1]];
    const [from, to] = [cell, cell + n - 1];
    cell += n;
    if (!id) continue;
    for (let row = Math.max(y - 3, Math.floor(from / width)); row <= Math.min(y + 3, Math.floor(to / width)); row++) {
      const col = Math.max(from - row * width, 0, Math.min(x, to - row * width, width - 1));
      const far = Math.max(Math.abs(col - x), Math.abs(row - y));
      if (far <= 3 && (!best || far < best.far)) best = { id, far };
    }
  }
  return best && rated.regions[best.id];
}

/** How common it was at a point, at the last rated date before a year. */
export function ratingAt(f: SpreadFile, at: [number, number], year: number): { region: string; level: number; text: string } | undefined {
  const { rated } = f;
  const region = rated && regionAt(rated, at);
  if (!region) return undefined;
  const i = rated.years.filter((y) => y <= year).length - 1;
  if (i < 0) return { region: region[0], level: 0, text: `The experts' ratings begin in ${roundYear(rated.years[0])}` };
  const level = Number(region[1][i]);
  return { region: region[0], level, text: `${rated.levels[level]} by ${roundYear(rated.years[i])}, as rated by archaeologists` };
}

/** A year as exact as such dates are: "5,530 BC", but 1788 stays 1788. */
export const roundYear = (y: number) => (y > 1500 ? String(y) : y <= 0 ? yearLabel(1 - Math.max(1, Math.round((1 - y) / 10) * 10)) : yearLabel(Math.max(1, Math.round(y / 10) * 10)));
