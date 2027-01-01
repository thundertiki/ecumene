// Which dates there are (from 300,000 BC to today, exact to the year, from 1500 to the month, from 1886 to the day),
// the ones on which the map changes, and where a date sits on the two parts of the date bar: the ruler (every year has
// its own width) and the strip (all of history at once).
import type { Manifest } from './borders';
import { type HDate, dayIndex, fromDayIndex, ordinal, parseDate, yearLabel } from './dates';

export const MIN_YEAR = -299999; // 300,000 BC
export const MONTH_START = 1500;
export const DAY_START = 1886; // CShapes day-exact borders start here
const HUNDREDS_FROM = -9999; // 10,000 BC: the ruler goes by centuries from here, by thousands of years before
const YEARS_FROM = -2999; // 3000 BC: by years from here

/** A date as the app keeps it: within the range, and no more exact than its time allows. */
export function normalize(h: HDate, today: HDate): HDate {
  if (h.y < MIN_YEAR) return { y: MIN_YEAR };
  if (ordinal(h) >= ordinal(today)) return { ...today };
  if (h.y < MONTH_START) return { y: h.y };
  if (h.y < DAY_START) return h.m ? { y: h.y, m: h.m } : { y: h.y };
  return fromDayIndex(dayIndex(h));
}

/** A date as a year with a fraction. */
export function yearOf(h: HDate): number {
  if (h.y < DAY_START) return h.y + ((h.m ?? 1) - 1) / 12;
  const first = dayIndex({ y: h.y });
  return h.y + (dayIndex(h) - first) / (dayIndex({ y: h.y + 1 }) - first);
}

/** Every date on which the borders change, first to last. */
export function changeDates(man: Manifest): HDate[] {
  return [
    ...[...man.tierA.map((s) => s.year), man.states.from, ...man.states.changes].map((y) => ({ y })),
    ...man.tierB.changes.map((d) => parseDate(d)!),
    { y: 2020, m: 1, d: 1 },
  ];
}

/** Dates in order, to go from one to the next. */
export class Stops {
  list: HDate[] = [];
  private all: HDate[] = [];
  private own = false;

  constructor(dates: HDate[]) {
    this.add(dates);
  }

  /** Go by these dates alone (a subject of Spreads); null: by the changes of the map again. */
  only(dates: HDate[] | null) {
    this.own = dates !== null;
    this.list = dates ?? this.all;
  }

  add(dates: HDate[]) {
    const all = new Map([...this.all, ...dates].map((h) => [ordinal(h), h]));
    this.all = [...all].sort((a, b) => a[0] - b[0]).map(([, h]) => h);
    if (!this.own) this.list = this.all;
  }

  after(h: HDate): HDate | undefined {
    return this.list.find((s) => ordinal(s) > ordinal(h));
  }

  before(h: HDate): HDate | undefined {
    return this.list.filter((s) => ordinal(s) < ordinal(h)).pop();
  }
}

/** A line from years to places through these points, straight between them. */
function scale(points: [year: number, at: number][]) {
  const between = (v: number, from: 0 | 1) => {
    const to = from ? 0 : 1;
    const i = Math.max(1, points.findIndex((p, k) => k > 0 && v <= p[from]));
    const k = v > points[points.length - 1][from] ? points.length - 1 : i;
    const [a, b] = [points[k - 1], points[k]];
    return a[to] + ((v - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  };
  return { at: (year: number) => between(year, 0), year: (at: number) => between(at, 1) };
}

// ---- The ruler ----
/** Pixels: 8 for a thousand years, then 10 for a century, 7 or 8 for a year, 3 for a month. */
const RULER = scale([[MIN_YEAR, 0], [HUNDREDS_FROM, 2320], [YEARS_FROM, 3020], [MONTH_START, 34513], [DAY_START, 37601], [DAY_START + 1000, 73601]]);
export const rulerAt = (h: HDate) => RULER.at(yearOf(h));

/** Where a change is this near (pixels) and years are close together or far apart, the ruler takes its exact date. */
const SNAP = 4;

/** The date at a place on the ruler: a change close by, else the nearest thousand years, century, year or month. */
export function rulerDate(at: number, stops: HDate[], today: HDate, snap = SNAP): HDate {
  const y = Math.max(MIN_YEAR, RULER.year(at));
  const byYear = y >= YEARS_FROM && y < DAY_START;
  if (!byYear || snap > SNAP) {
    const near = nearest(stops, (s) => Math.abs(rulerAt(s) - at));
    if (near && Math.abs(rulerAt(near) - at) <= snap) return near;
  }
  if (y >= DAY_START) {
    const month = Math.round(y * 12);
    return normalize({ y: Math.floor(month / 12), m: (month % 12) + 1, d: 1 }, today);
  }
  const step = y < HUNDREDS_FROM ? 1000 : y < YEARS_FROM ? 100 : 1;
  return normalize({ y: Math.round((y - 1) / step) * step + 1 }, today);
}

/** One step along the ruler, for the arrow keys. */
export function rulerStep(h: HDate, by: 1 | -1, today: HDate): HDate {
  // The step of the stretch it goes into: from 10,000 BC back by a thousand years, on by a century.
  const y = by < 0 ? yearOf(h) - 1e-6 : yearOf(h);
  if (y >= DAY_START) return normalize({ y: h.y, m: (h.m ?? 1) + (by > 0 || (h.d ?? 1) === 1 ? by : 0), d: 1 }, today);
  const step = y < HUNDREDS_FROM ? 1000 : y < YEARS_FROM ? 100 : 1;
  const k = (yearOf(h) - 1) / step;
  return normalize({ y: (by > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1) * step + 1 }, today);
}

export interface Tick { at: number; size: 0 | 1 | 2; label?: string }

/** The ruler's lines between two places. */
export function rulerTicks(from: number, to: number, today: HDate): Tick[] {
  const out: Tick[] = [];
  const last = yearOf(today);
  const every = (lo: number, hi: number, step: number, offset: number, kind: (y: number) => Omit<Tick, 'at'>) => {
    const [a, b] = [Math.max(lo, RULER.year(from)), Math.min(hi, last + 1e-9, RULER.year(to))];
    for (let k = Math.ceil((a - offset) / step - 1e-9); k * step + offset <= b; k++) {
      const y = k * step + offset;
      if (y < hi) out.push({ at: RULER.at(y), ...kind(y) });
    }
  };
  // Round years are counted from 1 BC, which is year 0: 10,000 BC is -9999.
  const round = (y: number, n: number) => (y <= 0 ? 1 - y : y) % n === 0;
  const year = (minor: number, major: number) => (y: number): Omit<Tick, 'at'> =>
    round(y, major) ? { size: 2, label: yearLabel(y) } : { size: round(y, minor) ? 1 : 0 };
  every(MIN_YEAR, HUNDREDS_FROM, 1000, 1, year(5000, 10000));
  every(HUNDREDS_FROM, YEARS_FROM, 100, 1, year(500, 1000));
  every(YEARS_FROM, DAY_START, 1, 0, year(5, 10));
  every(DAY_START, Infinity, 0.25, 0, (y) => (Number.isInteger(y) ? { size: 2, label: String(y) } : { size: 0 }));
  return out;
}

// ---- The strip ----
/** Shares of its width: a century gets more the more is known about it. */
const stripScale = (today: HDate) =>
  scale([[MIN_YEAR, 0], [HUNDREDS_FROM, 0.07], [YEARS_FROM, 0.13], [1, 0.32], [1000, 0.47], [1500, 0.6], [1800, 0.75], [1900, 0.86], [yearOf(today), 1]]);

/** The years written under the strip. */
export const STRIP_YEARS: [year: number, label: string][] = [[YEARS_FROM, '3000 BC'], [1, 'AD 1'], [1000, '1000'], [1500, '1500'], [1800, '1800'], [1900, '1900']];

export class Strip {
  private scale: ReturnType<typeof stripScale>;
  private places: [at: number, h: HDate][] = [];

  constructor(private stops: Stops, private today: HDate) {
    this.scale = stripScale(today);
    this.refresh();
  }

  /** The stops changed. The two ends are places to go to as well. */
  refresh() {
    this.places = [{ y: MIN_YEAR }, ...this.stops.list, this.today].map((h) => [this.at(h), h]);
  }

  /** Where a date is, from 0 to 1. */
  at(h: HDate): number {
    return this.scale.at(yearOf(h));
  }

  /** The moment at a place. */
  year(at: number): number {
    return this.scale.year(at);
  }

  /** The change nearest to a place: between two changes the map stays the same. */
  date(at: number): HDate {
    return nearest(this.places, ([x]) => Math.abs(x - at))![1];
  }
}

function nearest<T>(list: T[], far: (x: T) => number): T | undefined {
  let best: T | undefined;
  let least = Infinity;
  for (const x of list) {
    const d = far(x);
    if (d < least) [best, least] = [x, d];
  }
  return best;
}

// ---- Play ----
/** Changes a second. */
export const SPEEDS = [1, 2, 4, 8];

/** The speeds a device manages, from how long its last changes took to draw (milliseconds): the slowest always. */
export function speedsFor(took: number[]): number[] {
  if (took.length < 3) return SPEEDS;
  const typical = [...took].sort((a, b) => a - b)[Math.floor(took.length * 0.75)];
  return SPEEDS.filter((s, i) => !i || typical <= 1000 / s);
}
