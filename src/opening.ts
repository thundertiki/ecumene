// What a visitor without a link sees first: a date on which something happened on today's day of the year, from
// opening-day.ts. A strip says what, until the date changes or it is closed.
import { $ } from './dom';
import type { Camera } from './camera';
import type { Cards } from './cards';
import { type HDate, yearLabel } from './dates';
import type { Events } from './events';
import type { Globe } from './globe';
import type { OpeningDay } from './opening-day';
import type { View } from './view';

export interface OpeningDeps {
  view: View;
  globe: Globe;
  cards: Cards;
  camera: Camera;
  events: Events;
}

export class Opening {
  private date: HDate; // the date as the app shows it (a year alone before 1500, a month before 1886)

  constructor(private day: OpeningDay, private d: OpeningDeps) {
    this.date = d.view.date;
    $('today-open').innerHTML = '<span></span><b></b>';
    $('today-open').firstElementChild!.textContent = `On this day in ${yearLabel(day.date.y)}`;
    $('today-open').lastElementChild!.textContent = day.label;
    $('today-open').addEventListener('click', () => void this.open());
    $('today-close').addEventListener('click', () => this.close());
    document.body.classList.add('opening');
  }

  /** Another date is on show: the strip has had its use. */
  sync() {
    if (this.d.view.date !== this.date) this.close();
  }

  /** Outline the polities whose borders changed, once they are drawn. */
  outline() {
    if (this.day.kind !== 'borders' || this.d.view.date !== this.date) return;
    const ids = this.day.key.split(',').map((k) => this.d.view.find(k)?.id).filter((x) => x !== undefined);
    this.d.globe.flash(ids, 5000);
  }

  private close() {
    document.body.classList.remove('opening');
  }

  /** The card of what happened, with the map on it. */
  private async open() {
    const { cards, camera, events } = this.d;
    camera.tapped = this.day.at;
    if (this.day.kind === 'borders') return void cards.openPlace(this.day.key.split(',')[0]);
    const row = (await events.around(this.date)).find((e) => e[6] === this.day.key);
    if (!row) return;
    const [, , , label, type, desc, title, when] = row;
    void cards.show({ kind: 'event', props: { label, type, desc, title, when } });
  }
}
