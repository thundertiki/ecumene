// The ruler on the date bar: the years slide under a needle that stays in the middle, with a brass mark at every change
// of the borders. Pull it, flick it, tap a place on it, or use the arrow keys.
import { reducedMotion } from './dom';
import { type HDate, formatDate, ordinal } from './dates';
import { type Stops, rulerAt, rulerDate, rulerStep, rulerTicks } from './timeline';

export interface ScrubDeps {
  stops: Stops;
  today: HDate;
  date(): HDate;
  /** A finger or key went down on it. */
  begin(): void;
  /** The date while it moves; `rest` follows once it has stopped. */
  move(h: HDate): void;
  rest(): void;
}

const TAP_PX = 6; // a finger that moved less than this tapped
const TAP_SNAP = 14; // a tap this near a mark means the mark
const FRICTION_MS = 325; // how long a flick coasts
const INK = { text: '#a3acb9', tick: 'rgba(237, 231, 219, 0.28)', strong: 'rgba(237, 231, 219, 0.5)', brass: '#e0ae52', needle: '#ede7db' };

/** A canvas as sharp as the screen, drawn again when its size changes. Returns what to draw with, in CSS pixels. */
export function canvasIn(el: HTMLElement, draw: () => void) {
  const canvas = document.createElement('canvas');
  el.append(canvas);
  const g = canvas.getContext('2d')!;
  let [width, height] = [0, 0];
  const size = () => {
    [width, height] = [el.clientWidth, el.clientHeight];
    const dpr = window.devicePixelRatio || 1;
    [canvas.width, canvas.height] = [Math.round(width * dpr), Math.round(height * dpr)];
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  new ResizeObserver(size).observe(el);
  void document.fonts?.ready.then(() => draw());
  return { g, get width() { return width; }, get height() { return height; } };
}

export class DateRuler {
  private c: ReturnType<typeof canvasIn>;
  private at: number; // the place under the needle
  /** `caught`: it was still coasting, so a tap only stops it. */
  private hand: { x: number; from: number; moved: boolean; caught: boolean; trail: [t: number, x: number][] } | null = null;
  private coasting = false;
  private frame = 0; // the coasting or gliding under way
  private own = false; // the ruler itself is setting the date
  private wheel: ReturnType<typeof setTimeout> | undefined;

  constructor(private el: HTMLElement, private d: ScrubDeps) {
    this.at = rulerAt(d.date());
    this.c = canvasIn(el, () => this.draw());
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      cancelAnimationFrame(this.frame);
      el.setPointerCapture(e.pointerId);
      this.hand = { x: e.clientX, from: this.at, moved: false, caught: this.coasting, trail: [[e.timeStamp, e.clientX]] };
      this.coasting = false;
      d.begin();
    });
    el.addEventListener('pointermove', (e) => {
      const { hand } = this;
      if (!hand) return;
      if (!hand.moved && Math.abs(e.clientX - hand.x) < TAP_PX) return;
      hand.moved = true;
      hand.trail = [...hand.trail.filter(([t]) => e.timeStamp - t < 100), [e.timeStamp, e.clientX]];
      this.go(hand.from + hand.x - e.clientX);
    });
    const up = (e: PointerEvent) => {
      const { hand } = this;
      if (!hand) return;
      this.hand = null;
      if (!hand.moved) {
        if (e.type !== 'pointerup' || hand.caught) return d.rest();
        const at = this.at + e.clientX - el.getBoundingClientRect().left - this.c.width / 2;
        d.move(rulerDate(at, d.stops.list, d.today, TAP_SNAP));
        return d.rest();
      }
      const [[t0, x0], [t1, x1]] = [hand.trail[0], hand.trail[hand.trail.length - 1]];
      // A finger that stood still before it let go does not flick.
      const speed = t1 > t0 && e.timeStamp - t1 < 60 ? (x0 - x1) / (t1 - t0) : 0;
      if (Math.abs(speed) < 0.2 || reducedMotion.matches) return d.rest();
      this.coast(speed);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.frame);
      if (!this.wheel) d.begin();
      this.go(this.at + (e.deltaX + e.deltaY) * (e.deltaMode ? 20 : 0.5));
      clearTimeout(this.wheel);
      this.wheel = setTimeout(() => {
        this.wheel = undefined;
        d.rest();
      }, 200);
    }, { passive: false });
    el.addEventListener('keydown', (e) => {
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key] as 1 | -1 | undefined;
      if (!by || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      d.begin();
      d.move(rulerStep(d.date(), by, d.today));
      d.rest();
    });
  }

  /** The date is another one: go there, unless the ruler set it itself. */
  sync() {
    const { d, el } = this;
    el.setAttribute('aria-valuenow', String(d.date().y));
    el.setAttribute('aria-valuetext', formatDate(d.date()));
    if (this.own || this.hand) return;
    const to = rulerAt(d.date());
    cancelAnimationFrame(this.frame);
    this.coasting = false;
    const from = this.at;
    if (reducedMotion.matches || Math.abs(to - from) > 600) {
      this.at = to;
      return this.draw();
    }
    const start = performance.now();
    const step = (now: number) => {
      const f = Math.min(1, Math.max(0, now - start) / 200);
      this.at = from + (to - from) * (1 - (1 - f) ** 3);
      this.draw();
      if (f < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private go(at: number) {
    const { d } = this;
    this.at = Math.max(0, Math.min(rulerAt(d.today), at));
    const h = rulerDate(this.at, d.stops.list, d.today);
    if (ordinal(h) !== ordinal(d.date())) {
      this.own = true;
      d.move(h);
      this.own = false;
    }
    this.draw();
  }

  private coast(speed: number) {
    const from = this.at;
    const start = performance.now();
    this.coasting = true;
    const step = (now: number) => {
      const t = Math.max(0, now - start);
      this.go(from + speed * FRICTION_MS * (1 - Math.exp(-t / FRICTION_MS)));
      const left = Math.abs(speed) * Math.exp(-t / FRICTION_MS);
      if (left > 0.02 && this.at > 0 && this.at < rulerAt(this.d.today)) this.frame = requestAnimationFrame(step);
      else {
        this.coasting = false;
        this.d.rest();
      }
    };
    this.frame = requestAnimationFrame(step);
  }

  private draw() {
    if (!this.c) return;
    const { g, width, height } = this.c;
    if (!width) return;
    const { d, at } = this;
    const [left, right] = [at - width / 2, at + width / 2];
    const base = height - 17; // the years are written under this
    g.clearRect(0, 0, width, height);
    g.textAlign = 'center';
    g.font = "500 11px 'DM Sans', sans-serif";
    for (const t of rulerTicks(left - 50, right + 50, d.today)) {
      const x = t.at - left;
      g.fillStyle = t.size === 2 ? INK.strong : INK.tick;
      g.fillRect(Math.round(x) - 0.5, base - [4, 7, 9][t.size], 1, [4, 7, 9][t.size]);
      if (!t.label) continue;
      g.fillStyle = INK.text;
      g.fillText(t.label, x, height - 4);
    }
    const now = ordinal(d.date());
    for (const s of d.stops.list) {
      const x = rulerAt(s) - left;
      if (x < -3 || x > width + 3) continue;
      const on = ordinal(s) === now;
      g.fillStyle = INK.brass;
      g.globalAlpha = on ? 1 : 0.75;
      g.fillRect(x - (on ? 1.5 : 1), on ? 1 : 5, on ? 3 : 2, base - (on ? 11 : 15));
    }
    g.globalAlpha = 1;
    // The needle.
    const x = Math.round(width / 2);
    g.fillStyle = INK.needle;
    g.fillRect(x - 1, 0, 2, base);
    g.beginPath();
    g.moveTo(x - 5, 0);
    g.lineTo(x + 5, 0);
    g.lineTo(x, 6);
    g.fill();
  }
}

