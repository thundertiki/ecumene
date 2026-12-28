// Which event dots to show: the best-known ones from far away, more as you zoom in.
import { decimalYear, type HDate } from './dates';

/** A row of public/data/events/ (pipeline/parts.mjs). `weight`: Wikipedia language editions with an article (pipeline/event-weights.mjs). */
export type EventRow = [lon: number, lat: number, t: number, label: string, type: string, desc: string, title: string, when: string, weight: number];

/** Zoom levels at which dots are added, half a level apart. */
const STEPS = Array.from({ length: 13 }, (_, i) => 1 + i / 2);
export const ALL_FROM = STEPS[STEPS.length - 1];
/** Two dots shown together are at least this far apart on screen, until ALL_FROM. */
const SPACING_PX = 34;
/** A handful for the whole globe up to zoom 2; then four times as many per level, as the area in view shrinks. */
const most = (zoom: number) => 12 * 4 ** Math.max(0, zoom - 2);

/** Years around the date whose events show: wide in the distant past (sparse, approximate), narrow near the present. */
export const eventWindow = (h: HDate) => (h.y < 1500 ? 25 : h.y < 1886 ? 5 : 1);

/** A city's article is about the city, not its founding, so it counts for less than a battle's or a treaty's. */
const importance = (e: EventRow) => (e[4] === 'city' ? e[8] / 5 : e[8]);

/** The events around a date, best known first; `first`: the article of one to put before them all. */
export function eventsAround(all: EventRow[], date: HDate, first?: string): EventRow[] {
  const [t, w] = [decimalYear(date), eventWindow(date)];
  // Equally known: nearest to the date first.
  return all
    .filter((e) => Math.abs(e[2] - t) <= w)
    .sort((a, b) => Number(b[6] === first) - Number(a[6] === first) || importance(b) - importance(a) || Math.abs(a[2] - t) - Math.abs(b[2] - t));
}

/** Screen distance in pixels between two places at zoom 0 (512 px around the equator), near enough for spacing. */
function apart(a: EventRow, b: EventRow): number {
  const dLon = Math.abs(a[0] - b[0]);
  const x = Math.min(dLon, 360 - dLon) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return (Math.hypot(x, a[1] - b[1]) / 360) * 512;
}

/** For events in order of importance: the zoom from which each one shows. */
export function showFrom(ranked: EventRow[]): number[] {
  const from = ranked.map(() => ALL_FROM);
  let shown: number[] = [];
  for (const zoom of STEPS.slice(0, -1)) {
    const gap = SPACING_PX / 2 ** zoom;
    // Dots that already show stay: zooming in only ever adds.
    const next = [...shown];
    for (let i = 0; i < ranked.length && next.length < most(zoom); i++) {
      if (from[i] < zoom || next.some((k) => apart(ranked[i], ranked[k]) < gap)) continue;
      from[i] = zoom;
      next.push(i);
    }
    shown = next;
  }
  return from;
}

/**
 * The step the dots are at for a zoom, given the step before. Going out it holds on a little longer: opening a card
 * zooms the map out by 0.3, and the dot just tapped must not vanish.
 */
export function stepFor(zoom: number, before = STEPS[0]): number {
  const now = Math.min(ALL_FROM, Math.max(STEPS[0], Math.floor(zoom * 2) / 2));
  return now < before && zoom > before - 0.35 ? before : now;
}

/**
 * The events, kept in parts by era (`data/events/`): a date loads the parts its years reach into, then their
 * neighbours. A part that could not load is asked for again the next time.
 */
export class Events {
  private froms: Promise<number[]> | null = null;
  private parts = new Map<number, Promise<EventRow[]>>();

  constructor(private json: (f: string) => Promise<any>) {}

  private index(): Promise<number[]> {
    return (this.froms ??= this.json('events/index.json').catch((e) => {
      this.froms = null;
      throw e;
    }));
  }

  private part(from: number): Promise<EventRow[]> {
    let p = this.parts.get(from);
    if (!p) {
      this.parts.set(from, (p = this.json(`events/${from}.json`)));
      p.catch(() => this.parts.delete(from));
    }
    return p;
  }

  /** Every event that can show on `date`, and maybe more. */
  async around(date: HDate): Promise<EventRow[]> {
    try {
      const froms = await this.index();
      const [t, w] = [decimalYear(date), eventWindow(date)];
      const [a, b] = [partAt(froms, t - w), partAt(froms, t + w)];
      const rows = (await Promise.all(froms.slice(a, b + 1).map((f) => this.part(f)))).flat();
      for (const f of [froms[a - 1], froms[b + 1]]) if (f !== undefined) this.part(f).catch(() => {});
      return rows;
    } catch (e) {
      console.error('events', e);
      return [];
    }
  }

  /** Get the other parts too, one after the other, the nearest first, so that every date also works offline. */
  async prepare(date: HDate): Promise<void> {
    const froms = await this.index();
    const here = partAt(froms, decimalYear(date));
    for (const from of [...froms].sort((x, y) => Math.abs(froms.indexOf(x) - here) - Math.abs(froms.indexOf(y) - here))) {
      await this.part(from);
    }
  }
}

/** The part with year `t`; the first also has everything before it. */
const partAt = (froms: number[], t: number) => Math.max(0, froms.filter((f) => f <= t).length - 1);
