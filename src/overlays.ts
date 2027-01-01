// What is drawn over the borders for the date on show: event dots, capitals and the early-human layer. The Events button
// is a per-device choice; early humans always show before AD 1500, capitals always from a middle zoom.
import { $, showToast } from './dom';
import type { Globe } from './globe';
import { decimalYear, ordinal } from './dates';
import { type Events, eventsAround } from './events';
import type { View } from './view';

/** 3400 BC: the first states. */
const STATES_FROM = -3399;
/** When the Roman roads can show. The data has hardly any dates, so only while about all of them were in use. */
export const ROADS = [100, 400];

export class Overlays {
  private events = true;
  private roads = false;
  /** The opening event's article: its dot shows from far away while its years are on the map. */
  first: string | undefined;
  /** A subject of Spreads is open: only the events go with it. */
  plain = false;
  /** The quiz is open: nothing goes over the borders. */
  quiet = false;

  constructor(private globe: Globe, private view: View, private rows: Events) {
    try {
      const kept = JSON.parse(localStorage.getItem('hg-layers') ?? '{}');
      this.events = kept.events !== false;
      this.roads = kept.roads === true;
    } catch {
      /* storage unavailable */
    }
    this.showButton();
    $('events-btn').addEventListener('click', () => {
      this.events = !this.events;
      this.changed();
    });
    $('roads-btn').addEventListener('click', () => {
      this.roads = !this.roads;
      this.changed();
      view.say();
    });
  }

  private changed() {
    this.showButton();
    try { localStorage.setItem('hg-layers', JSON.stringify({ events: this.events, roads: this.roads })); } catch { /* storage unavailable */ }
    this.refresh(false);
  }

  private get roadYears(): boolean {
    const { y } = this.view.date;
    return !this.plain && !this.quiet && y >= ROADS[0] && y <= ROADS[1];
  }

  /** The line under the date, with the roads on the map: how sure they are instead of how old the peoples. */
  note(text: string): string {
    return this.roads && this.roadYears ? text.replace(/ · peoples c\. .*?(?= · loading|$)/, ' · roads: most courses estimated') : text;
  }

  private refreshRoads() {
    $('roads-btn').hidden = !this.roadYears;
    void this.globe.setRoads(this.roads && this.roadYears).catch((e) => {
      console.warn('roads', e);
      this.roads = false;
      this.showButton();
      this.view.say();
      showToast('Could not load the roads.');
    });
  }

  /**
   * Dots follow the date; while it moves they hide and return once it settles (no flicker). In deep time the borders
   * hardly change, and people spreading over the world is what there is to see: that moves along.
   */
  refresh(moving: boolean) {
    this.refreshRoads();
    if (this.quiet) return void this.globe.hideOverlays(false);
    const { date } = this.view;
    const human = !this.plain && (!moving || date.y < STATES_FROM);
    if (moving || this.plain) void this.globe.hideOverlays(human);
    if (human) void this.globe.showHuman(decimalYear(date));
    if (moving) return;
    if (!this.plain) void this.globe.showCapitals(ordinal(date));
    void this.rows.around(date).then((rows) => {
      if (this.view.date === date && !this.quiet) void this.globe.setEvents(this.events ? eventsAround(rows, date, this.first) : null);
    });
  }

  private showButton() {
    $('events-btn').setAttribute('aria-pressed', String(this.events));
    $('events-btn').classList.toggle('off', !this.events);
    $('roads-btn').setAttribute('aria-pressed', String(this.roads));
  }
}
