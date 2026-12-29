// The map on a screen nobody touches (a TV), steered by the app that shows it: `?tv` in the address. That app sends window events named
// "ecumene", and hears what is on the map as a line in the console that starts with "SHOWS ". No page is loaded again for either.
import { HDate, parseDate } from './dates';
import { hashOf } from './links';

export interface RemoteDeps {
  date(): HDate;
  tour(): { id: string; stop: string } | null;
  setDate(h: HDate, moving: boolean): void;
  openTour(id: string, stop: string | undefined, clean: boolean): void;
  step(by: number): void;
  endTour(): void;
  /** The text of the open stop goes off the map, or comes back. */
  text(show: boolean): void;
}

/** What one event asks for; undefined for anything else. The text may come from outside, so each part is checked. */
export type Ask = { date: HDate; moving: boolean } | { tour: string; stop?: string } | { step: 1 | -1 } | { clean: boolean } | { end: true };

export function readAsk(d: any): Ask | undefined {
  if (!d || typeof d !== 'object') return undefined;
  const id = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x);
  if (typeof d.date === 'string') {
    const date = parseDate(d.date);
    return date ? { date, moving: d.moving === true } : undefined;
  }
  if (id(d.tour)) return { tour: d.tour, stop: id(d.stop) ? d.stop : undefined };
  if (d.step === 1 || d.step === -1) return { step: d.step };
  if (typeof d.clean === 'boolean') return { clean: d.clean };
  return d.end === true ? { end: true } : undefined;
}

export class Remote {
  private clean = false;
  private said = '';

  constructor(private d: RemoteDeps) {
    document.body.classList.add('tv');
    window.addEventListener('ecumene', (e) => {
      const ask = readAsk((e as CustomEvent).detail);
      if (ask) this.do(ask);
    });
  }

  private do(ask: Ask) {
    const { d } = this;
    if ('date' in ask) d.setDate(ask.date, ask.moving);
    else if ('tour' in ask) d.openTour(ask.tour, ask.stop, this.clean);
    else if ('step' in ask) d.step(ask.step);
    else if ('clean' in ask) {
      this.clean = ask.clean;
      document.body.classList.toggle('clean', ask.clean);
      d.text(!ask.clean);
    } else d.endTour();
    this.say();
  }

  /** What is on the map now, when that changed. */
  say() {
    const t = this.d.tour();
    const now = JSON.stringify({ date: hashOf(this.d.date()), ...(t && { tour: t.id, stop: t.stop }), clean: this.clean });
    if (now !== this.said) console.log('SHOWS ' + (this.said = now));
  }
}
