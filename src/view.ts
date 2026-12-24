// The date on show and the borders drawn for it. Every change of date goes through show(), so there is one order of
// events: the latest call wins, whichever border file arrives first.
import type { Globe } from './globe';
import { HDate, ordinal } from './dates';
import { Manifest, Pick, pickBorders, precisionText } from './borders';
import { changedFeatures } from './changes';
import { nameAt } from './names';
import { placeKey } from './links';
import { showToast } from './dom';

export class View {
  date: HDate;
  pick: Pick;
  private seq = 0;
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
    // Say so when a border file takes a moment (the first 1886–2019 load is about 0.8 MB).
    const slow = setTimeout(() => seq === this.seq && this.onPrecision(precisionText(pick, date) + ' · loading…'), 300);
    try {
      await this.globe.show(pick);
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
    globe.flash(ch.map((f) => f.id!));
    const names = [...new Set(ch.map((f) => (pick.tier === 'B' ? nameAt(f.properties!, pick.iso!) : f.properties!.NAME)))];
    showToast('Changed: ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3} more` : ''));
  }

  /** The next date after this one on which the borders change, or null on the present-day map. */
  nextChange(): string | HDate | null {
    const { pick } = this;
    if (pick.tier === 'A') {
      const y = this.manifest.tierA.map((s) => s.year).find((s) => s > pick.snapshotYear!);
      return y !== undefined ? { y } : { y: 1886, m: 1, d: 1 };
    }
    if (pick.tier === 'C') return null;
    const later = (this.globe.current?.features ?? []).map((f) => f.properties!.start as string).filter((s) => s > pick.iso!).sort()[0];
    return later ?? { y: 2020, m: 1, d: 1 };
  }

  /** The feature for a link or timeline key in the borders now shown. */
  find(key: string) {
    const { tier, iso } = this.pick;
    return this.globe.current?.features.find((x) => {
      const p = x.properties!;
      if (tier === 'B') return String(p.gwcode) === key && p.start <= iso! && p.end >= iso!;
      return placeKey({ tier, props: p }) === key;
    });
  }
}
