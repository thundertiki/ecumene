// The date on show and the borders drawn for it. Every change of date goes through show(), so there is one order of
// events: the latest call wins, whichever border file arrives first.
import type { Globe } from './globe';
import { HDate, ordinal } from './dates';
import { Manifest, Pick, onMap, pickBorders, precisionText } from './borders';
import { MAX_CHANGED, changedFeatures } from './changes';
import { nameAt } from './names';
import { placeKey } from './links';
import { showToast } from './dom';

export class View {
  date: HDate;
  pick: Pick;
  private seq = 0;
  private drawing: Promise<void> | null = null; // the borders last asked for, until they are on screen
  private drawn: { date: HDate; pick: Pick; features: any } | null = null; // what was on the map before this render

  /** The date changed (`moving`: the slider is being dragged or played); its borders are still loading. */
  onDate: (moving: boolean) => void = () => {};
  /** What to say about how exact the borders are. */
  onPrecision: (text: string) => void = () => {};

  constructor(private globe: Globe, private manifest: Manifest, date: HDate) {
    this.date = date;
    this.pick = pickBorders(date, manifest);
  }

  /**
   * Go to `date` and draw its borders. `flash`: outline the polities that changed since the previous date (stepping,
   * not dragging or playing); `force`: also after a long jump. Resolves true when this call is still the latest one
   * (its borders are the ones shown).
   */
  async show(date: HDate, { moving = false, flash = false, force = false } = {}): Promise<boolean> {
    const before = this.drawn;
    this.date = date;
    const pick = (this.pick = pickBorders(date, this.manifest));
    const seq = ++this.seq;
    this.onPrecision(precisionText(pick, date));
    this.onDate(moving);
    // While dragging or playing, a new date waits until the last one is drawn: replacing it sooner would cancel every
    // drawing before it shows, and the map would stand still. Only the latest of the waiting dates goes on.
    while (moving && this.drawing) {
      await this.drawing;
      if (seq !== this.seq) return false;
    }
    // Say so when a border file takes a moment (the first 1886–2019 load is about 0.8 MB).
    const slow = setTimeout(() => seq === this.seq && this.onPrecision(precisionText(pick, date) + ' · loading…'), 300);
    try {
      const shown = this.globe.show(pick);
      const drawing = (this.drawing = shown.then(() => this.globe.drawn()).catch(() => {}).then(() => {
        if (this.drawing === drawing) this.drawing = null;
      }));
      await shown;
      if (seq === this.seq) {
        this.onPrecision(precisionText(pick, date));
        this.drawn = { date, pick, features: this.globe.current };
        if (flash && before) this.flashChanges(before, force);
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

  private flashChanges(before: { date: HDate; pick: Pick; features: any }, force: boolean) {
    const { pick, globe } = this;
    const days = force ? 0 : Math.abs(ordinal(this.date) - ordinal(before.date));
    const ch = changedFeatures(before.features, before.pick, globe.current, pick, days);
    if (!ch.length) return;
    globe.flash(ch.slice(0, MAX_CHANGED).map((f) => f.id!));
    const names = [...new Set(ch.map((f) => (pick.tier === 'B' ? nameAt(f.properties!, pick.iso!) : f.properties!.NAME)))];
    showToast('Changed: ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3} more` : ''));
  }

  /** The next date after this one on which the borders change, or null on the present-day map. */
  nextChange(): string | HDate | null {
    const { pick, manifest } = this;
    if (pick.tier === 'A') {
      const { from, changes } = manifest.states;
      const y = pick.at === undefined
        ? [...manifest.tierA.map((s) => s.year), from].find((s) => s > pick.snapshotYear!)
        : changes.find((c) => c > pick.at!);
      return y !== undefined ? { y } : { y: 1886, m: 1, d: 1 };
    }
    if (pick.tier === 'C') return null;
    const later = (this.globe.current?.features ?? []).map((f) => f.properties!.start as string).filter((s) => s > pick.iso!).sort()[0];
    return later ?? { y: 2020, m: 1, d: 1 };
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
