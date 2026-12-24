// Which date a visitor without a link starts on, from public/data/today.json (pipeline/today.mjs).
import { type HDate, parseDate } from './dates';

/** `key`: an event's Wikipedia article, or the CShapes codes of the polities whose borders changed. */
export type TodayRow = [date: string, kind: 'event' | 'borders', label: string, lon: number, lat: number, key: string];

export interface OpeningDay {
  date: HDate;
  kind: TodayRow[1];
  label: string;
  at: [number, number];
  key: string;
}

/** The opening for this day of the year, or undefined when there is none. */
export function openingFor(days: Record<string, TodayRow>, today: HDate): OpeningDay | undefined {
  const two = (n: number) => String(n).padStart(2, '0');
  const row = days[`${two(today.m!)}-${two(today.d!)}`];
  const date = row && parseDate(row[0]);
  return date ? { date, kind: row[1], label: row[2], at: [row[3], row[4]], key: row[5] } : undefined;
}
