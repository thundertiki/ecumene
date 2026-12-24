// The date bar: date box, step arrows, Next change, era tabs and the slider (which covers one era at a time).
import { $, showToast } from './dom';
import { HDate, formatDate, parseDate, yearLabel } from './dates';
import { ERAS, dateToPos, eraOf, eraRange, normalize, posToDate, step } from './timeline';
import { DayPicker } from './day-picker';
import type { View } from './view';

export interface DateBarDeps {
  view: View;
  today: HDate;
  /** A new date chosen by hand: ends a tour and closes the card. */
  setDate(h: HDate, how?: { moving?: boolean; flash?: boolean; force?: boolean }): void;
  stopPlay(): void;
}

export class DateBar {
  private slider = $<HTMLInputElement>('slider');
  private input = $<HTMLInputElement>('date-input');
  private precision = $('precision');
  private endLabels = document.querySelectorAll<HTMLElement>('.timebar .row.small > span:not(#precision)');
  private tabs: HTMLButtonElement[];
  private era = -1;

  constructor(private d: DateBarDeps) {
    const { slider, input } = this;
    const { view, today, setDate, stopPlay } = d;
    slider.step = '1';
    this.tabs = ERAS.map((e, i) => this.tab(e.label, i));
    // Below 360 px the era names abbreviate so six tabs fit one row.
    const narrow = window.matchMedia('(max-width: 359px)');
    const labelTabs = () => this.tabs.forEach((b, i) => (b.textContent = narrow.matches ? ERAS[i].tiny : ERAS[i].short));
    narrow.addEventListener('change', labelTabs);
    labelTabs();

    // "Next change": jump to the next date the map changes, and outline what changed.
    $('next-change').addEventListener('click', () => {
      stopPlay();
      const next = view.nextChange();
      const to = typeof next === 'string' ? parseDate(next) : next;
      if (!to) return showToast('No later changes: this is the present-day map.');
      setDate(normalize(to, today), { flash: true, force: true });
    });
    slider.addEventListener('input', () => {
      stopPlay();
      setDate(posToDate(Number(slider.value), today), { moving: true });
    });
    for (const [id, by] of [['prev', -1], ['next', 1]] as const) {
      $(id).addEventListener('click', () => {
        stopPlay();
        setDate(step(view.date, by, today), { flash: true });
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

  /** Show the view's date. `moving`: the slider set it, so leave the slider where it is. */
  sync(moving: boolean) {
    const { slider, input } = this;
    const { date } = this.d.view;
    input.value = formatDate(date);
    input.classList.remove('bad');
    this.showEra(eraOf(date));
    if (!moving) slider.value = String(dateToPos(date, this.d.today));
    slider.style.setProperty('--at', `${((Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100}%`);
  }

  setPrecision(text: string) {
    this.precision.textContent = text;
  }

  private tab(label: string, i: number): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = 'era';
    b.setAttribute('aria-label', label);
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => {
      this.d.stopPlay();
      const [lo, hi] = eraRange(i, this.d.today);
      const pos = Number(this.slider.value);
      this.showEra(i);
      if (pos < lo || pos > hi) this.d.setDate(posToDate(lo, this.d.today));
    });
    $('eras').append(b);
    return b;
  }

  private showEra(i: number) {
    if (i === this.era) return;
    this.era = i;
    const [lo, hi] = eraRange(i, this.d.today);
    this.slider.min = String(lo);
    this.slider.max = String(hi);
    this.tabs.forEach((b, k) => {
      b.classList.toggle('on', k === i);
      b.setAttribute('aria-selected', String(k === i));
    });
    this.tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.endLabels[0].textContent = i === 0 ? '300,000 BC' : yearLabel(ERAS[i].start);
    this.endLabels[1].textContent = i + 1 < ERAS.length ? yearLabel(ERAS[i + 1].start) : 'Today';
  }
}
