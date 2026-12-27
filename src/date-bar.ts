// The date bar: Play, the date box between the arrows to the change before and after, the speed, and the two ways to
// move through time: the ruler (date-ruler.ts) and the strip (date-strip.ts).
import { $, showToast } from './dom';
import { type HDate, formatDate, parseDate } from './dates';
import { DateRuler, type ScrubDeps } from './date-ruler';
import { DateStrip } from './date-strip';
import { DayPicker } from './day-picker';
import { type Stops, normalize } from './timeline';
import type { View } from './view';

export interface DateBarDeps {
  view: View;
  stops: Stops;
  today: HDate;
  /** A new date chosen by hand: ends a tour and closes the card. */
  setDate(h: HDate, how?: { moving?: boolean; flash?: boolean; far?: boolean }): void;
  stopPlay(): void;
}

export class DateBar {
  private input = $<HTMLInputElement>('date-input');
  private precision = $('precision');
  private ruler: DateRuler;
  private strip: DateStrip;

  constructor(d: DateBarDeps) {
    const { input } = this;
    const { view, stops, today, setDate, stopPlay } = d;
    const scrub: ScrubDeps = {
      stops, today,
      date: () => view.date,
      begin: () => {
        stopPlay();
        void view.prepare(true);
      },
      move: (h) => setDate(h, { moving: true }),
      rest: () => void view.settle(),
    };
    this.ruler = new DateRuler($('ruler'), scrub);
    this.strip = new DateStrip($('strip'), scrub);

    // To the change before or after, with what changed outlined.
    for (const [id, to, none] of [
      ['prev', () => stops.before(view.date), 'No earlier changes'],
      ['next', () => stops.after(view.date), 'No later changes: this is the present-day map'],
    ] as const) {
      $(id).addEventListener('click', () => {
        stopPlay();
        const h = to();
        if (!h) return showToast(none);
        setDate(h, { flash: true, far: true });
      });
    }
    $('date-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const h = parseDate(input.value);
      if (!h) { input.classList.add('bad'); return; }
      stopPlay();
      setDate(normalize(h, today), { flash: true });
      input.blur();
    });
    input.addEventListener('focus', () => input.select());
    new DayPicker(input, { today, date: () => view.date, pick: (h) => (stopPlay(), setDate(h, { flash: true })) });
  }

  /** Show the view's date. */
  sync(date: HDate) {
    this.input.value = formatDate(date);
    this.input.classList.remove('bad');
    this.ruler.sync();
    this.strip.sync();
  }

  /** The stops changed. */
  refresh() {
    this.ruler.sync();
    this.strip.refresh();
  }

  setPrecision(text: string) {
    this.precision.textContent = text;
  }
}
