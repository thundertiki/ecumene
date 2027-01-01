// "Save a video" in the ⋯ menu: two dates, a shape and a length. The map takes the shape of the clip, so that what shows is
// what is saved; afterwards everything is as it was.
import { $, showToast } from './dom';
import type { Camera, Snapshot } from './camera';
import type { Cards } from './cards';
import { LENGTHS, SIZES, type Shape, clipCredit, clipDates, clipLabel, shareAlike } from './clip';
import { type HDate, formatDate, ordinal, parseDate } from './dates';
import type { Globe } from './globe';
import { hashOf } from './links';
import type { Overlays } from './overlays';
import type { Sheet } from './sheet';
import { type Stops, normalize } from './timeline';
import type { View } from './view';

export interface ClipDeps {
  globe: Globe;
  view: View;
  camera: Camera;
  sheet: Sheet;
  cards: Cards;
  overlays: Overlays;
  stops: Stops;
  today: HDate;
  stopPlay(): void;
  writeHash(): string;
  /** End a tour and a subject of Spreads: a clip is of the normal map. */
  plain(): void;
}

/** Encoding needs WebCodecs. The Android app's web view can encode, but has no way to save a file. */
export const canClip = () => typeof VideoEncoder !== 'undefined' && !(window as any).Capacitor;

export class ClipControl {
  private before: { at: Snapshot; date: HDate; hash: string } | null = null;
  private shape: Shape = window.innerWidth > window.innerHeight ? 'wide' : 'upright';
  private seconds = LENGTHS[1];
  private from: HDate = { y: 0 };
  private to: HDate = { y: 0 };
  private work: AbortController | null = null;
  private url = '';
  /** Shorter side of the video; the page check makes a small one. */
  side = 1080;

  constructor(private d: ClipDeps) {
    const btn = $('clip-btn');
    btn.hidden = !canClip();
    btn.addEventListener('click', () => this.open());
    $('clip-close').addEventListener('click', () => (this.work ? this.work.abort() : this.close()));
    $('clip-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.read('from') && this.read('to')) void this.make();
    });
    for (const end of ['from', 'to'] as const) $(`clip-${end}`).addEventListener('change', () => this.read(end) && void d.view.show(this[end]));
    for (const [id, set] of [
      ['clip-shape', (v: string) => { this.shape = v as Shape; this.fit(); }],
      ['clip-length', (v: string) => (this.seconds = Number(v))],
    ] as const) {
      $(id).addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b) return;
        set(b.value);
        this.sync();
      });
    }
    $('clip-save').addEventListener('click', () => void this.save());
    $('clip-again').addEventListener('click', () => this.stage('form'));
    window.addEventListener('resize', () => this.before && !this.work && this.fit());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.before) $('clip-close').click(); });
  }

  get isOpen(): boolean {
    return this.before !== null;
  }

  /** The address while it is open: the view it goes back to. */
  get hash(): string | undefined {
    return this.before?.hash;
  }

  private open() {
    const { d } = this;
    if (this.before) return;
    d.stopPlay();
    d.plain();
    d.cards.clear();
    d.sheet.set('peek');
    this.before = { at: d.camera.snapshot(), date: d.view.date, hash: d.writeHash() };
    // To begin with: from the date on show for a while, or the time up to it when that runs into today.
    const { y } = d.view.date;
    const span = y < -9999 ? 20000 : y < -3399 ? 2000 : y < 1500 ? 300 : 100;
    const late = y + span > d.today.y;
    this.from = normalize({ y: late ? y - span : y }, d.today);
    this.to = late ? d.view.date : normalize({ y: y + span }, d.today);
    if (ordinal(this.to) <= ordinal(this.from)) this.to = d.today;
    d.overlays.quiet = true;
    d.overlays.refresh(false);
    document.body.classList.add('clipping');
    this.stage('form');
    this.sync();
    this.fit();
    void d.view.prepare(true);
    void d.view.show(this.from);
  }

  private close() {
    const { d, before } = this;
    if (!before) return;
    this.before = null;
    this.forget();
    document.body.classList.remove('clipping');
    $('clip').hidden = $('clip-video').hidden = true;
    $('map').removeAttribute('style');
    d.globe.map.setPixelRatio(window.devicePixelRatio);
    d.globe.map.resize();
    d.overlays.quiet = false;
    d.camera.restore(before.at, d.sheet.state);
    void d.view.show(before.date);
  }

  private stage(name: 'form' | 'work' | 'done') {
    if (name !== 'done') this.forget();
    $('clip').hidden = false;
    for (const s of ['form', 'work', 'done']) $(`clip-${s}`).hidden = s !== name;
    $('clip-video').hidden = name !== 'done';
    $('clip-close').setAttribute('aria-label', name === 'work' ? 'Stop' : 'Close');
  }

  private forget() {
    $<HTMLVideoElement>('clip-video').removeAttribute('src');
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = '';
    this.file = null;
  }

  /** What is chosen, on the buttons and in the boxes. */
  private sync() {
    for (const [id, v] of [['clip-shape', this.shape], ['clip-length', String(this.seconds)]]) {
      for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === v));
    }
    for (const end of ['from', 'to'] as const) $<HTMLInputElement>(`clip-${end}`).value = formatDate(this[end]);
    $('clip-terms').hidden = !shareAlike(this.from, this.to);
  }

  /** Take over a date that was typed. False when it cannot be one. */
  private read(end: 'from' | 'to'): boolean {
    const box = $<HTMLInputElement>(`clip-${end}`);
    const h = parseDate(box.value);
    box.classList.toggle('bad', !h);
    if (!h) return false;
    this[end] = normalize(h, this.d.today);
    this.sync();
    return true;
  }

  /** Give the map the shape of the clip, as large as fits above the panel. */
  private fit() {
    const { map } = this.d.globe;
    const [w, h] = SIZES[this.shape];
    const box = $('clip').getBoundingClientRect();
    const beside = box.height > window.innerHeight * 0.7; // the panel at the side of a low, wide screen
    const [roomW, roomH] = beside ? [box.left - 16, window.innerHeight - 16] : [window.innerWidth - 16, box.top - 16];
    const scale = Math.min(roomW / w, roomH / h);
    const [cw, ch] = [Math.round(w * scale), Math.round(h * scale)];
    const place = { left: `${Math.round((roomW - cw) / 2) + 8}px`, top: `${Math.round((roomH - ch) / 2) + 8}px`, right: 'auto', bottom: 'auto', width: `${cw}px`, height: `${ch}px` };
    Object.assign($('map').style, place);
    Object.assign($('clip-video').style, place);
    map.resize();
    map.jumpTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  }

  private async make() {
    const { d, seconds } = this;
    if (this.work) return;
    if (ordinal(this.from) > ordinal(this.to)) [this.from, this.to] = [this.to, this.from];
    if (ordinal(this.from) === ordinal(this.to)) return showToast('Choose two different dates');
    const { from, to } = this;
    this.sync();
    this.stage('work');
    const work = (this.work = new AbortController());
    const { map } = d.globe;
    const size = SIZES[this.shape].map((n) => 2 * Math.round((n * this.side) / 2160)) as [number, number];
    const bar = $<HTMLProgressElement>('clip-progress');
    bar.value = 0;
    const lock = await navigator.wakeLock?.request('screen').catch(() => undefined); // the work stops with the screen
    d.globe.namesAtOnce = true;
    map.getCanvas().inert = true;
    try {
      const { record } = await import('./clip-recorder');
      map.setPixelRatio(size[0] / $('map').clientWidth);
      await d.view.show(from, { moving: true });
      await Promise.race([map.once('idle'), new Promise((r) => setTimeout(r, 8000))]); // hills and rivers
      const blob = await record({
        map, size, dates: clipDates(from, to, seconds, d.today), signal: work.signal,
        key: (h) => hashOf(d.stops.before({ ...h, d: (h.d ?? 1) + 1 }) ?? from),
        show: (h) => d.view.show(h, { moving: true }),
        label: (h) => clipLabel(h, from, to),
        credit: clipCredit(from, to),
        progress: (done) => (bar.value = done),
      });
      if (!blob) return this.stage('form');
      this.file = new File([blob], `ecumene ${formatDate(from)} to ${formatDate(to)}.${blob.type.split('/')[1]}`, { type: blob.type });
      this.url = URL.createObjectURL(blob);
      $<HTMLVideoElement>('clip-video').src = this.url;
      $('clip-save').textContent = this.shares ? 'Save or share' : 'Save';
      this.stage('done');
    } catch (e) {
      console.error('clip', e);
      showToast('The video could not be made on this device.');
      this.stage('form');
    } finally {
      this.work = null;
      void lock?.release();
      d.globe.namesAtOnce = false;
      map.getCanvas().inert = false;
      map.setPixelRatio(window.devicePixelRatio);
      void d.view.settle();
    }
  }
  private file: File | null = null;

  /** Phones: the share sheet saves to the photos; a download would land among the files. */
  private get shares(): boolean {
    return Boolean(this.file && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [this.file] }));
  }

  private async save() {
    if (!this.file) return;
    if (this.shares) {
      try {
        return await navigator.share({ files: [this.file] });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    Object.assign(document.createElement('a'), { href: this.url, download: this.file.name }).click();
  }
}
