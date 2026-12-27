// What is drawn over the borders for the date on show: event dots, capitals and the early-human layer. The Events button
// is a per-device choice; early humans always show before AD 1500, capitals always from a middle zoom.
import { $ } from './dom';
import type { Globe } from './globe';
import { decimalYear, ordinal } from './dates';
import { type EventRow, eventsAround } from './events';
import type { View } from './view';

/** 3400 BC: the first states. */
const STATES_FROM = -3399;

export class Overlays {
  private events = true;
  /** The opening event's article: its dot shows from far away while its years are on the map. */
  first: string | undefined;
  /** A subject of Spreads is open: only the events go with it. */
  plain = false;

  /** `rows`: every event, once the overlay data has loaded (none if it could not). */
  constructor(private globe: Globe, private view: View, private rows: Promise<EventRow[]>) {
    try {
      this.events = JSON.parse(localStorage.getItem('hg-layers') ?? '{}').events !== false;
    } catch {
      /* storage unavailable */
    }
    this.showButton();
    $('events-btn').addEventListener('click', () => {
      this.events = !this.events;
      this.showButton();
      try { localStorage.setItem('hg-layers', JSON.stringify({ events: this.events })); } catch { /* storage unavailable */ }
      this.refresh(false);
    });
  }

  /**
   * Dots follow the date; while it moves they hide and return once it settles (no flicker). In deep time the borders
   * hardly change, and people spreading over the world is what there is to see: that moves along.
   */
  refresh(moving: boolean) {
    const { date } = this.view;
    const human = !this.plain && (!moving || date.y < STATES_FROM);
    if (moving || this.plain) void this.globe.hideOverlays(human);
    if (human) void this.globe.showHuman(decimalYear(date));
    if (moving) return;
    if (!this.plain) void this.globe.showCapitals(ordinal(date));
    void this.rows.then((rows) => {
      if (this.view.date === date) void this.globe.setEvents(this.events ? eventsAround(rows, date, this.first) : null);
    });
  }

  private showButton() {
    $('events-btn').setAttribute('aria-pressed', String(this.events));
    $('events-btn').classList.toggle('off', !this.events);
  }
}
