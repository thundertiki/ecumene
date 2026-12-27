// Play through time, from one change of the map to the next. The next change waits until the last one is drawn, and
// the speed button only offers what this device has shown it can keep up with.
import { $ } from './dom';
import type { HDate } from './dates';
import { SPEEDS, type Stops, speedsFor } from './timeline';
import type { View } from './view';

export class Playback {
  private btn = $('play');
  private speedBtn = $('speed');
  private speed = SPEEDS[0];
  private run = 0; // counts the times it was started or stopped: a loop that is no longer the latest ends
  private playing = false;
  private took: number[] = [];

  /** `begin`: called when playing starts, to end what does not go with it (a tour, an open card). */
  constructor(private view: View, private stops: Stops, begin: () => void) {
    this.btn.addEventListener('click', () => {
      if (this.playing) return this.stop();
      begin();
      this.playing = true;
      this.btn.textContent = '❚❚';
      this.btn.setAttribute('aria-label', 'Pause');
      void view.prepare(true);
      void this.play(++this.run);
    });
    this.speedBtn.addEventListener('click', () => {
      const can = speedsFor(this.took);
      this.setSpeed(can[(can.indexOf(this.speed) + 1) % can.length]);
    });
    this.setSpeed(this.speed);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    this.run++;
    this.btn.textContent = '▶';
    this.btn.setAttribute('aria-label', 'Play through time');
    void this.view.settle();
  }

  private async play(run: number) {
    const { view, stops } = this;
    let next: HDate | undefined = stops.after(view.date) ?? stops.list[0];
    while (next) {
      const start = performance.now();
      const file = view.pick.file;
      const shown = await view.show(next, { moving: true });
      if (run !== this.run) return;
      if (!shown) break;
      const took = performance.now() - start;
      // Another file may have had to load: that says nothing about the drawing.
      if (view.pick.file === file) this.took = [...this.took.slice(-11), took];
      const can = speedsFor(this.took);
      if (!can.includes(this.speed)) this.setSpeed(can[can.length - 1]);
      await new Promise((r) => setTimeout(r, Math.max(0, 1000 / this.speed - took)));
      if (run !== this.run) return;
      next = stops.after(view.date);
    }
    this.stop();
  }

  private setSpeed(speed: number) {
    this.speed = speed;
    this.speedBtn.textContent = `${speed}×`;
    this.speedBtn.setAttribute('aria-label', `Speed: ${speed} ${speed === 1 ? 'change' : 'changes'} a second`);
  }
}
