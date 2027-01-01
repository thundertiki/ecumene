// The date on show and the borders drawn for it. Every change of date goes through show(), so there is one order of
// events: the latest call wins, whichever border file arrives first.
import type { Globe } from './globe';
import type { HDate } from './dates';
import { Manifest, Pick, onMap, pickBorders, precisionText } from './borders';
import { MAX_CHANGED, changedFeatures } from './changes';
import { nameAt } from './names';
import { placeKey } from './links';
import { hideToast, showToast } from './dom';

export class View {
  date: HDate;
  pick: Pick;
  private seq = 0;
  private moving = false;
  private drawing: Promise<void> | null = null; // the borders last asked of MapLibre while moving, until they are on screen
  private preparing = false;
  private settling: Promise<void> = Promise.resolve();

  /** The date changed (`moving`: it is being dragged or played); its borders may still be loading. */
  onDate: (moving: boolean) => void = () => {};
  /** The borders of the date are on the map, to stay. */
  onShown: () => void = () => {};
  /** What to say about how exact the borders are. */
  onPrecision: (text: string) => void = () => {};

  constructor(private globe: Globe, private manifest: Manifest, date: HDate) {
    this.date = date;
    this.pick = pickBorders(date, manifest);
  }

  /**
   * Go to `date` and draw its borders. `moving`: more dates follow at once, so only the quick drawing, until settle().
   * `flash`: outline the polities that changed since the previous date; `far`: also when that was long before. Resolves
   * true when this call is still the latest one and its borders are on the map.
   */
  async show(date: HDate, { moving = false, flash = false, far = false } = {}): Promise<boolean> {
    const from = this.pick;
    this.date = date;
    this.moving = moving;
    const pick = (this.pick = pickBorders(date, this.manifest));
    const seq = ++this.seq;
    this.onPrecision(precisionText(pick, date));
    this.onDate(moving);
    if (moving) hideToast(); // what changed is about a date that is gone
    let quick = (moving || flash) && this.globe.sweep(pick);
    // Say so when a border file takes a moment (the first 1886–2019 load is about 0.8 MB).
    const slow = setTimeout(() => seq === this.seq && this.onPrecision(precisionText(pick, date) + ' · loading…'), 300);
    try {
      if (moving) {
        if (!quick && (await this.globe.prepare(pick))) {
          if (seq !== this.seq) return false;
          quick = this.globe.sweep(pick);
        }
        if (quick) {
          clearTimeout(slow);
          this.onPrecision(precisionText(pick, date));
          await this.globe.painted();
          return seq === this.seq;
        }
        // No quick drawing here: MapLibre draws every date. A new one waits until the last is on the map, as replacing
        // it sooner would cancel every drawing before it shows.
        while (seq === this.seq && this.drawing) await this.drawing;
        if (seq !== this.seq) return false;
      }
      const shown = this.globe.show(pick);
      if (moving) {
        const drawing = (this.drawing = shown.then(() => this.globe.drawn()).catch(() => {}).then(() => {
          if (this.drawing === drawing) this.drawing = null;
        }));
      }
      await shown;
      if (seq === this.seq) {
        this.onPrecision(precisionText(pick, date));
        if (!moving) this.onShown();
        if (flash) await this.flashChanges(from, far, seq);
      }
    } catch (e) {
      if (seq === this.seq) showToast('Could not load borders for this date. Showing the previous map.');
      console.error(e);
      return false;
    } finally {
      clearTimeout(slow);
    }
    return seq === this.seq;
  }

  /** Fetch the borders of a date without showing them; throws when that fails. */
  async load(date: HDate) {
    await this.globe.features(pickBorders(date, this.manifest));
  }

  /** Say again how exact the borders are. */
  say() {
    this.onPrecision(precisionText(this.pick, this.date));
  }

  /** The date stopped moving: draw it in full, with everything that goes over the borders. */
  settle(): Promise<void> {
    if (this.moving) this.settling = this.show(this.date).then(() => {});
    return this.settling;
  }

  /**
   * Get the border files ready for quick changes of date, the nearest first: one after the other in the background, or
   * all at once when someone is about to need them (`now`).
   */
  async prepare(now = false): Promise<void> {
    const { manifest: m, pick, globe } = this;
    if (now) void globe.prepare(pick);
    else if (this.preparing) return;
    this.preparing = true;
    const picks: Pick[] = [
      ...m.tierA.map((s) => ({ y: s.year })), ...m.states.files.map((f) => ({ y: f.from })), { y: 1886 }, { y: 2020 },
    ].map((h) => pickBorders(h, m));
    const here = picks.findIndex((p) => p.file === pick.file);
    const near = picks.map((p, i) => [Math.abs(i - here), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    for (const p of near) {
      if (now) void globe.prepare(p);
      else await globe.prepare(p);
    }
  }

  private async flashChanges(from: Pick, far: boolean, seq: number) {
    const { pick, globe } = this;
    const before = await globe.features(from);
    if (seq !== this.seq) return;
    const ch = changedFeatures(before, from, globe.current, pick, far);
    if (!ch.length) return;
    globe.flash(ch.slice(0, MAX_CHANGED).map((f) => f.id!));
    const names = [...new Set(ch.map((f) => (pick.tier === 'B' ? nameAt(f.properties!, pick.iso!) : f.properties!.NAME)))];
    showToast('Changed: ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3} more` : ''));
  }

  /** The feature for a link or timeline key in the borders now shown: the largest, when a name has several. */
  find(key: string) {
    const { pick } = this;
    const found = (this.globe.current?.features ?? []).filter((x) => placeKey({ tier: pick.tier, props: x.properties! }) === key && onMap(x.properties!, pick));
    return pick.at === undefined ? found[0] : found.sort((a, b) => b.properties!.area - a.properties!.area)[0];
  }

  /**
   * The key for a link made when the map before 1886 was a snapshot: its name if that is still on the map, else what
   * stands in its place in that year ("Manchu Empire" in 1650: "Qing Dynasty").
   */
  async keyNow(key: string, oldNames: () => Promise<Record<string, [number, string | null][]>>): Promise<string | undefined> {
    const { at } = this.pick;
    if (at === undefined || this.find(key)) return key;
    return (await oldNames())[key]?.filter(([from]) => from <= at).pop()?.[1] ?? undefined;
  }
}
