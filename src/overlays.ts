// What is drawn over the borders for the date on show: event dots and the early-human layer. The Events button is a
// per-device choice; early humans always show before AD 1500.
import { $ } from './dom';
import type { Globe } from './globe';
import { decimalYear } from './dates';
import { type EventRow, eventsAround } from './events';
import type { View } from './view';

export class Overlays {
  private events = true;
  private timer: ReturnType<typeof setTimeout> | undefined;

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

  /** Dots follow the date; while the slider is moving they hide and return once it settles (no flicker). */
  refresh(moving: boolean) {
    clearTimeout(this.timer);
    const apply = () => this.rows.then((rows) => {
      const { date } = this.view;
      void this.globe.setEvents(this.events ? eventsAround(rows, date) : null);
      void this.globe.showHuman(decimalYear(date));
    });
    if (!moving) return void apply();
    void this.globe.hideOverlays();
    this.timer = setTimeout(apply, 250);
  }

  private showButton() {
    $('events-btn').setAttribute('aria-pressed', String(this.events));
    $('events-btn').classList.toggle('off', !this.events);
  }
}
