// The strip on the date bar: all of history in one line, higher where the borders change more often. Drag along it to
// cross any stretch of time; it stops at changes only, so every movement shows another map.
import { canvasIn, type ScrubDeps } from './date-ruler';
import { type HDate, formatDate, ordinal } from './dates';
import { STRIP_YEARS, Strip } from './timeline';

const BAR = 4; // pixels a bar takes

export class DateStrip {
  private c: ReturnType<typeof canvasIn>;
  private strip: Strip;
  private held = false;

  constructor(private el: HTMLElement, private d: ScrubDeps) {
    this.strip = new Strip(d.stops, d.today);
    this.c = canvasIn(el, () => this.draw());
    const go = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const h = this.strip.date(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)));
      if (ordinal(h) !== ordinal(d.date())) d.move(h);
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      this.held = true;
      d.begin();
      go(e);
    });
    el.addEventListener('pointermove', (e) => this.held && go(e));
    for (const ev of ['pointerup', 'pointercancel'] as const) {
      el.addEventListener(ev, () => {
        if (!this.held) return;
        this.held = false;
        this.draw();
        d.rest();
      });
    }
    el.addEventListener('keydown', (e) => {
      const list = d.stops.list;
      const keys: Record<string, () => HDate | undefined> = {
        ArrowLeft: () => d.stops.before(d.date()), ArrowDown: () => d.stops.before(d.date()),
        ArrowRight: () => d.stops.after(d.date()), ArrowUp: () => d.stops.after(d.date()),
        Home: () => list[0], End: () => d.today,
      };
      const to = keys[e.key]?.();
      if (!to || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      d.begin();
      d.move(to);
      d.rest();
    });
  }

  /** The stops changed. */
  refresh() {
    this.strip.refresh();
    this.draw();
  }

  sync() {
    const { d, el } = this;
    el.setAttribute('aria-valuenow', String(d.date().y));
    el.setAttribute('aria-valuetext', formatDate(d.date()));
    this.draw();
  }

  private draw() {
    if (!this.c) return;
    const { g, width, height } = this.c;
    if (!width) return;
    const base = height - 16;
    g.clearRect(0, 0, width, height);
    const bars = new Array<number>(Math.floor(width / BAR)).fill(0);
    for (const s of this.d.stops.list) bars[Math.min(bars.length - 1, Math.floor(this.strip.at(s) * bars.length))]++;
    const most = Math.max(...bars);
    const now = this.strip.at(this.d.date()) * width;
    bars.forEach((n, i) => {
      const x = (i * width) / bars.length;
      const h = n ? 4 + Math.sqrt(n / most) * (base - 8) : 2;
      g.fillStyle = x + BAR / 2 <= now ? '#e0ae52' : 'rgba(237, 231, 219, 0.32)';
      g.fillRect(x, base - h, BAR - 1, h);
    });
    g.fillStyle = '#a3acb9';
    g.font = "500 11px 'DM Sans', sans-serif";
    g.textAlign = 'center';
    for (const [y, label] of STRIP_YEARS) g.fillText(label, this.strip.at({ y }) * width, height - 3);
    g.textAlign = 'right';
    g.fillText('Now', width, height - 3);
    // The thumb.
    const x = Math.max(3, Math.min(width - 3, now));
    g.fillStyle = '#11161f';
    g.beginPath();
    g.roundRect(x - 5, 0, 10, base + 2, 5);
    g.fill();
    g.fillStyle = this.held ? '#ede7db' : '#e0ae52';
    g.beginPath();
    g.roundRect(x - 3, 1, 6, base, 3);
    g.fill();
  }
}
