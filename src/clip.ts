// A stretch of history as a video: which date each picture shows, what is written on it, and whom it credits. The page:
// clip-control.ts; drawing and encoding: clip-recorder.ts.
import { type HDate, MONTHS, dayIndex, fromDayIndex, ordinal, yearLabel } from './dates';
import { DAY_START, Stops, Strip, yearOf } from './timeline';

export const FPS = 30;
/** Seconds the last picture stays. */
export const HOLD = 1.5;
export const LENGTHS = [10, 20, 40];

export type Shape = 'upright' | 'wide';
/** Width and height of the picture in pixels, and of the map it is made from in CSS pixels at most. */
export const SIZES: Record<Shape, [number, number]> = { upright: [1080, 1920], wide: [1920, 1080] };

/** A moment (`yearOf`) as a date as exact as the map knows it. */
export function momentDate(year: number): HDate {
  if (year < DAY_START) return { y: Math.floor(year + 1e-9) };
  const y = Math.floor(year);
  const first = dayIndex({ y });
  return fromDayIndex(first + Math.floor((year - y) * (dayIndex({ y: y + 1 }) - first) + 1e-6));
}

/**
 * The date of each picture: an even move along the strip, where a century gets more room the more is known about it. The
 * last one is exactly `to`, and stays.
 */
export function clipDates(from: HDate, to: HDate, seconds: number, today: HDate): HDate[] {
  const strip = new Strip(new Stops([]), today);
  const [a, b] = [strip.at(from), strip.at(to)];
  const n = Math.round(seconds * FPS);
  const moving = Array.from({ length: n }, (_, i) => (i ? momentDate(strip.year(a + ((b - a) * i) / n)) : from));
  return [...moving, ...Array.from({ length: Math.round(HOLD * FPS) }, () => to)];
}

/** The date written on a clip: the year, and for short stretches since 1886 the month or the day. */
export function clipLabel(h: HDate, from: HDate, to: HDate): string {
  const years = yearOf(to) - yearOf(from);
  if (from.y < DAY_START || years > 15) return yearLabel(h.y);
  const { m, d } = { m: 1, d: 1, ...h };
  return years > 1 ? `${MONTHS[m - 1]} ${h.y}` : `${d} ${MONTHS[m - 1]} ${h.y}`;
}

const DAY_EXACT = { y: DAY_START };
/** Does a stretch show CShapes? Then the clip is a new version of it, under the same licence. */
export const shareAlike = (from: HDate, to: HDate) => ordinal(to) >= ordinal(DAY_EXACT) && from.y < 2020;

/** The lines at the foot of a clip: what its map is made of, and what may be done with it. */
export function clipCredit(from: HDate, to: HDate): string[] {
  const sources = [
    ...(from.y < DAY_START ? [...(to.y >= -3399 ? ['Cliopatria (CC BY 4.0)'] : []), 'historical-basemaps (GPL-3.0)'] : []),
    ...(shareAlike(from, to) ? ['CShapes 2.0 (CC BY-NC-SA 4.0)'] : []),
    ...(to.y >= 2020 ? ['Natural Earth'] : []),
  ];
  return [
    `Borders, simplified: ${sources.join(', ')}`,
    ...(from.y < DAY_START ? ['Borders before 1886 are approximate'] : []),
    ...(shareAlike(from, to) ? ['This video: CC BY-NC-SA 4.0, not for commercial use'] : []),
  ];
}
