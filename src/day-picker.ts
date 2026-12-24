// Month and day picker: hold the date with a finger. Typing a date on a phone is slow, and a slider step is too coarse to
// hit one day. A month applies at once (the map changes behind it), a day also closes the picker.
import { $, showToast } from './dom';
import { type HDate, MONTHS, daysIn, ordinal, yearLabel } from './dates';
import { DAY_START, MONTH_START } from './timeline';

const HOLD_MS = 450;
const SLOP_PX = 10;

export interface DayPickerDeps {
  today: HDate;
  date(): HDate;
  pick(h: HDate): void;
}

export class DayPicker {
  private box = $<HTMLDialogElement>('day-picker');

  constructor(input: HTMLInputElement, private d: DayPickerDeps) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let from: { x: number; y: number } | null = null; // where a finger went down, while it is down
    let held = false;
    const hold = () => {
      clearTimeout(timer);
      if (held) return;
      held = true;
      input.blur();
      this.open();
    };
    input.addEventListener('pointerdown', (e) => {
      held = false;
      // While typing, a long press selects text as usual.
      if (e.pointerType === 'mouse' || document.activeElement === input) return;
      from = { x: e.clientX, y: e.clientY };
      timer = setTimeout(hold, HOLD_MS);
    });
    const end = () => {
      clearTimeout(timer);
      from = null;
    };
    input.addEventListener('pointermove', (e) => from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP_PX && end());
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) input.addEventListener(ev, end);
    // Android's own long press comes as a context menu; without this it would select the text and open the keyboard.
    input.addEventListener('contextmenu', (e) => {
      if (!from && !held) return;
      e.preventDefault();
      hold();
    });
    // The finger lifting must not count as a tap, which would focus the input or press what is under it now.
    input.addEventListener('touchend', (e) => held && e.preventDefault());
    this.box.addEventListener('click', (e) => e.target === this.box && this.box.close()); // the backdrop
  }

  private open() {
    if (this.d.date().y < MONTH_START) return showToast(`Months from ${MONTH_START}, days from ${DAY_START}`);
    this.draw();
    this.box.showModal();
    this.box.querySelector<HTMLElement>('.months .on')?.focus();
  }

  private draw() {
    const { today } = this.d;
    const { y, m = 1, d = 1 } = this.d.date();
    const byDay = y >= DAY_START;
    const title = document.createElement('h2');
    title.id = 'day-title';
    title.textContent = yearLabel(y);
    const close = document.createElement('button');
    close.className = 'ghost close';
    close.textContent = '✕';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.box.close());

    const months = this.grid('months', MONTHS, m, (i) => ordinal({ y, m: i, d: 1 }) <= ordinal(today), (i) => {
      this.d.pick(byDay ? { y, m: i, d: Math.min(d, daysIn(y, i, today)) } : { y, m: i });
      if (!byDay) return this.box.close();
      this.draw();
      this.box.querySelector<HTMLElement>('.months .on')?.focus();
    });
    const parts: HTMLElement[] = [title, close, months];
    if (byDay) {
      const all = Array.from({ length: daysIn(y, m, { y: 0 }) }, (_, i) => String(i + 1));
      parts.push(this.grid('days', all, d, (i) => i <= daysIn(y, m, today), (i) => {
        this.d.pick({ y, m, d: i });
        this.box.close();
      }));
    }
    this.box.replaceChildren(...parts);
  }

  /** Buttons numbered from 1. */
  private grid(name: string, labels: string[], on: number, can: (i: number) => boolean, pick: (i: number) => void): HTMLElement {
    const el = document.createElement('div');
    el.className = name;
    labels.forEach((label, k) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.disabled = !can(k + 1);
      b.classList.toggle('on', k + 1 === on);
      if (k + 1 === on) b.setAttribute('aria-current', 'date');
      b.addEventListener('click', () => pick(k + 1));
      el.append(b);
    });
    return el;
  }
}
