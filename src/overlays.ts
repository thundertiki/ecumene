// What is drawn over the borders for the date on show: event dots and the early-human layer. The Events button is a
// per-device choice; early humans always show before AD 1500.
import { $ } from './dom';
import type { Globe } from './globe';
import { HDate, decimalYear } from './dates';
import type { View } from './view';

/** Events shown around the date: wide in the distant past (sparse, approximate), narrow near the present. */
const eventWindow = (h: HDate) => (h.y < 1500 ? 25 : h.y < 1886 ? 5 : 1);

export class Overlays {
  private events = true;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** `loaded` settles once the overlay data is on the map. */
  constructor(private globe: Globe, private view: View, private loaded: Promise<void>) {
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
    const apply = () => this.loaded.then(() => {
      const { date } = this.view;
      return this.globe.updateOverlays(decimalYear(date), eventWindow(date), { events: this.events, human: true });
    });
    if (!moving) return void apply();
    this.loaded.then(() => this.globe.hideOverlays());
    this.timer = setTimeout(apply, 250);
  }

  private showButton() {
    $('events-btn').setAttribute('aria-pressed', String(this.events));
    $('events-btn').classList.toggle('off', !this.events);
  }
}
