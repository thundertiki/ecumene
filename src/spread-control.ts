// The Spreads button: the list of subjects, and what an open one changes around the map (its legend, the dates the ruler
// goes by, the line under the date, what a tap means). Reading the files: spreads.ts; drawing: globe.ts, spread-layer.ts.
import { $, showToast } from './dom';
import type { DateBar } from './date-bar';
import { type HDate, decimalYear, yearLabel } from './dates';
import type { Globe, Hit } from './globe';
import type { Overlays } from './overlays';
import { esc } from './panel';
import type { Sheet } from './sheet';
import { dotRadius } from './spread-layer';
import { type PlaceRow, type Source, type SpreadFile, type SpreadIndexEntry, type Start, frontYears, km, landYear, nearestPlace, ratingAt, roundYear, spreadLine, spreadStops } from './spreads';
import type { Stops } from './timeline';
import type { TourControl } from './tour-control';
import type { View } from './view';

export interface SpreadDeps {
  globe: Globe;
  view: View;
  sheet: Sheet;
  stops: Stops;
  overlays: Overlays;
  bar: DateBar;
  tours: TourControl;
  today: HDate;
  json(file: string): Promise<any>;
  stopPlay(): void;
  writeHash(): void;
  setDate(h: HDate): unknown;
  clearCard(): void;
}

const FINGER = 12;

/** HTML: where something is from, with its licence. A place or start that cites its own paper: that. */
export function sourceLine(sources: (Source | undefined)[], own?: { cite?: string; url?: string }): string {
  const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  if (own?.cite && own.url) return `Source: ${link(own.url, own.cite)}. Position approximate.`;
  const list = sources.filter((s) => s !== undefined);
  if (!list.length) return '';
  const notes = list.flatMap((s) => (s.note ? [` ${esc(s.note)}`] : [])).join('');
  return `${list.length > 1 ? 'Sources' : 'Source'}: ${list.map((s) => `${link(s.url, s.short)} (${link(s.licenceUrl, s.licence)})`).join(', ')}.${notes}`;
}

export function placeCard(f: SpreadFile, p: PlaceRow): Hit {
  const [name, , , year, within, kind, source, extra] = p;
  const meta = [`About ${roundYear(year)}${within ? `, give or take ${within} years` : ''}`, f.kinds[kind]];
  if (year > 1500) meta[0] = `${year}${within ? `, give or take ${within} years` : ''}`;
  return { kind: 'spread', card: { name, meta, text: extra?.note ?? '', source: sourceLine([f.sources[source]], extra) } };
}

export function startCard(f: SpreadFile, s: Start): Hit {
  return { kind: 'spread', card: { name: s.name, meta: ['Starting point', `From about ${roundYear(s.year)}`], text: s.note, source: sourceLine([], s) } };
}

export function landCard(f: SpreadFile, at: [number, number], year: number, years?: Int16Array): Hit {
  const rating = ratingAt(f, at, year);
  const near = nearestPlace(f, at, year);
  const close = near && f.front && near.km <= f.front.km;
  const crops = f.front?.cropland && year >= f.front.cropland.from ? f.front.cropland : undefined;
  const since = crops && !close && years ? landYear(f.front!, years, at, year) : undefined;
  const meta = [
    ...(crops && since !== undefined ? [`Cropland ${since <= crops.from ? `by ${yearLabel(crops.from)}` : `from about ${roundYear(Math.round(since / 10) * 10)}`} (estimate)`] : []),
    ...(rating ? [rating.text] : []),
    ...(near && near.km < 1500 ? [`Nearest dated place: ${near.place[0]}, ${roundYear(near.place[3])}, ${Math.max(1, Math.round(near.km / 10)) * 10} km away`] : []),
  ];
  const text = !f.front ? '' : close
    ? `The coloured land is what lies within about ${f.front.km} km of a dated place. Not everyone there farmed.`
    : crops ? (since !== undefined ? `Crops had come to cover ${crops.percent}% of the land here.` : `Crops covered less than ${crops.percent}% of the land here, as far as is known.`)
    : 'No dated place near here yet in these lists. They are full in Europe and thin in Africa and South America, so it does not mean that nobody did.';
  return { kind: 'spread', card: { name: rating?.region ?? f.title, meta, text, source: sourceLine([...(rating ? [f.sources[f.rated!.source]] : []), ...(crops && !close ? [f.sources[crops.source]] : [])]) } };
}

export class SpreadControl {
  /** The open subject. */
  file: SpreadFile | null = null;
  /** Its grid of years. */
  private years?: Int16Array;
  private index: Promise<SpreadIndexEntry[]> | null = null;
  private seq = 0;

  constructor(private d: SpreadDeps) {
    const { globe, sheet } = d;
    $('spreads-btn').addEventListener('click', () => void this.list());
    $('spread-close').addEventListener('click', () => this.close());
    globe.spreadHits = {
      dot: (at) => this.dotAt(at),
      land: (at, point) => (this.file && globe.onLand(point) ? landCard(this.file, [at.lng, at.lat], this.year, this.years) : null),
    };
    new ResizeObserver(() => document.documentElement.style.setProperty('--legend-h', `${$('spread-legend').offsetHeight}px`)).observe($('spread-legend'));
    $('view-spread').addEventListener('click', async (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-spread]')?.dataset.spread;
      if (!id) return;
      sheet.set('peek');
      if (this.file?.id === id) return;
      if (await this.open(id)) d.setDate({ y: this.file!.opens });
    });
  }

  /** What the line under the date says, while a subject is open. */
  get line(): string | undefined {
    return this.file ? spreadLine(this.file, this.year) : undefined;
  }

  private get year(): number {
    return Math.floor(decimalYear(this.d.view.date));
  }

  /** The date changed. */
  sync(moving: boolean) {
    this.d.globe.showSpread(this.year, moving);
  }

  private async list() {
    const { sheet, tours, stopPlay, globe } = this.d;
    stopPlay();
    tours.exit();
    globe.select(undefined);
    try {
      const list = await (this.index ??= this.d.json('spreads/index.json') as Promise<SpreadIndexEntry[]>);
      $('view-spread').innerHTML = `<h2>How things spread</h2>${list.map((s) => `
        <button type="button" class="tour-row" data-spread="${esc(s.id)}">
          <span class="tr-title">${esc(s.title)}</span>
          <span class="tr-meta">${s.places.toLocaleString('en-US')} dated places · from ${roundYear(s.from)}</span>
          <span class="tr-sum">${esc(s.summary)}</span>
        </button>`).join('')}`;
      sheet.view('spread');
      sheet.set('half');
    } catch {
      this.index = null;
      showToast('Could not load the list.');
    }
  }

  /** Lay a subject over the map on the date on show. False when it is unknown or does not load. */
  async open(id: string): Promise<boolean> {
    const { globe, tours, stops, bar, overlays, today, json, clearCard, writeHash } = this.d;
    const seq = ++this.seq;
    const file = await (json(`spreads/${id}.json`) as Promise<SpreadFile>).catch(() => null);
    if (seq !== this.seq) return false;
    if (!file) {
      showToast('Could not load this subject.');
      return false;
    }
    tours.exit();
    clearCard();
    await globe.setSpread(file, this.year);
    if (seq !== this.seq) return false;
    this.file = file;
    this.years = file.front && frontYears(file.front);
    stops.only(spreadStops(file, today));
    bar.refresh();
    overlays.plain = true;
    $('spread-title').textContent = file.title;
    $('spread-dot').textContent = file.dot;
    $('spread-fresh').textContent = `Reached in the last ${file.fresh} years`;
    $('spread-land').hidden = !file.front;
    $('spread-land-text').textContent = file.land ?? 'Land near it, newest bright';
    this.chrome();
    overlays.refresh(false);
    this.sync(false);
    bar.setPrecision(this.line!);
    writeHash();
    return true;
  }

  /** Back to the normal map, on the same date. */
  close() {
    this.seq++; // one that is still loading does not open either
    if (!this.file) return;
    const { globe, stops, bar, overlays, view, writeHash, clearCard, stopPlay } = this.d;
    stopPlay();
    this.file = null;
    clearCard();
    void globe.setSpread(null);
    stops.only(null);
    bar.refresh();
    overlays.plain = false;
    overlays.refresh(false);
    this.chrome();
    view.say();
    writeHash();
  }

  private chrome() {
    const on = Boolean(this.file);
    $('spread-legend').hidden = !on;
    $('spreads-btn').setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('spread-open', on);
  }

  /** The starting point or dated place under a finger, the nearest one. */
  private dotAt(at: { x: number; y: number }): Hit | undefined {
    const { file, year } = this;
    if (!file) return undefined;
    const { map } = this.d.globe;
    const c = map.getCenter();
    const far = (p: [number, number]) => {
      if (km(p, [c.lng, c.lat]) > 9000) return Infinity; // behind the globe
      const q = map.project(p);
      return Math.hypot(q.x - at.x, q.y - at.y);
    };
    const start = file.starts.find((s) => s.year <= year && far(s.at) <= FINGER);
    if (start) return startCard(file, start);
    const reach = Math.max(FINGER, dotRadius(map.getZoom())[1]);
    let best: { p: PlaceRow; d: number } | undefined;
    for (const p of file.places) {
      if (p[3] > year) break;
      const d = far([p[1], p[2]]);
      if (d <= reach && (!best || d <= best.d)) best = { p, d };
    }
    return best && placeCard(file, best.p);
  }
}
