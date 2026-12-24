// Play through time: moves the slider at a steady pace, so deep time and recent decades both pass.
import { $, showToast } from './dom';
import { hashOf } from './links';
import { HDate } from './dates';
import { SLIDER_MAX, posToDate } from './timeline';
import type { View } from './view';

const SPEEDS = [1, 3, 10];

export class Playback {
  private btn = $('play');
  private slider = $<HTMLInputElement>('slider');
  private speed = 0;
  private playing = false;
  private last = 0;
  private lastRender = 0;
  private pos = 0;

  /** `begin`: called when playing starts, to end what does not go with it (a tour, an open card). */
  constructor(private view: View, private today: HDate, begin: () => void) {
    const { btn, slider } = this;
    // Long press on play cycles the speed (a tap still plays or pauses).
    let pressTimer: ReturnType<typeof setTimeout> | undefined;
    let longPressed = false;
    btn.addEventListener('pointerdown', () => {
      longPressed = false;
      pressTimer = setTimeout(() => {
        longPressed = true;
        this.speed = (this.speed + 1) % SPEEDS.length;
        showToast(`Speed ${SPEEDS[this.speed]}×`);
      }, 500);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => clearTimeout(pressTimer));
    btn.addEventListener('click', () => {
      if (longPressed) return void (longPressed = false);
      if (this.playing) return this.stop();
      begin();
      this.pos = Number(slider.value) >= Number(slider.max) ? Number(slider.min) : Number(slider.value);
      this.playing = true;
      this.last = 0;
      btn.textContent = '❚❚';
      btn.setAttribute('aria-label', 'Pause');
      requestAnimationFrame(this.frame);
    });
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    this.btn.textContent = '▶';
    this.btn.setAttribute('aria-label', 'Play through time');
  }

  private frame = (ts: number) => {
    if (!this.playing) return;
    const { slider, view } = this;
    const dt = this.last ? Math.min(ts - this.last, 100) : 0;
    this.last = ts;
    // 1× crosses the whole track in about 4 minutes.
    this.pos = Math.min(Number(slider.max), this.pos + (SLIDER_MAX / 240000) * SPEEDS[this.speed] * dt);
    if (ts - this.lastRender > 120 || this.pos >= Number(slider.max)) {
      this.lastRender = ts;
      slider.value = String(Math.round(this.pos));
      const h = posToDate(Math.round(this.pos), this.today);
      if (hashOf(h) !== hashOf(view.date)) void view.show(h, { moving: true });
    }
    if (this.pos >= Number(slider.max)) return this.stop();
    requestAnimationFrame(this.frame);
  };
}
