// Runs a guided tour: which stop is open, what it puts on the map, and the buttons around the sheet that follow it.
// The text itself is tour-panel.ts; the tour format and links are tours.ts.
import { $, showToast } from './dom';
import type { Camera } from './camera';
import type { Globe } from './globe';
import { HDate, formatDate, parseDate } from './dates';
import { onMap, precisionText } from './borders';
import { placeKey } from './links';
import type { Sheet } from './sheet';
import { normalize } from './timeline';
import { type Tour, type TourIndexEntry, blocLookup, findStop, stops, tourHash, validateTour } from './tours';
import { TourPanel } from './tour-panel';
import type { View } from './view';

export interface TourDeps {
  globe: Globe;
  view: View;
  camera: Camera;
  sheet: Sheet;
  today: HDate;
  json(file: string): Promise<any>;
  stopPlay(): void;
  closeMenu(): void;
  writeHash(): void;
  /** A tour starts: what does not go with it ends. */
  begin(): void;
}

export class TourControl {
  /** The open tour and the stop the map shows. */
  current: { tour: Tour; stop: string } | null = null;
  /** Everything of the open stop is on the map (its camera flight may still be landing). For the page checks. */
  ready = false;
  private text: TourPanel;
  private index: Promise<TourIndexEntry[]> | null = null;

  constructor(private d: TourDeps) {
    const { globe, sheet } = d;
    this.text = new TourPanel($('view-tour'), {
      open: async (id) => {
        const t = await this.load(id);
        if (!t) return showToast('Tour not found');
        void this.apply(t, stops(t)[0].id, 'tour');
      },
      go: (stopId) => void (this.current && this.apply(this.current.tour, stopId)),
    });
    $('peek-open').addEventListener('click', () => this.reopen());
    $('back-to-tour').addEventListener('click', () => this.reopen());
    $('peek-prev').addEventListener('click', () => this.step(-1));
    $('peek-next').addEventListener('click', () => this.step(1));
    $('peek-tours').addEventListener('click', () => $('tours-btn').click());
    $('tours-btn').addEventListener('click', async () => {
      d.stopPlay();
      this.exit();
      d.closeMenu();
      globe.select(undefined);
      sheet.view('tour');
      sheet.set('half');
      try {
        this.text.showIndex(await this.loadIndex());
      } catch {
        showToast('Could not load tours.');
      }
    });
    globe.onArrow((aid) => {
      const a = this.current?.tour.arrows?.find((x) => x.id === aid);
      if (!this.current || !a) return;
      sheet.view('tour');
      sheet.set('half');
      this.text.showArrow(this.current.tour, a, this.current.stop);
      this.syncChrome();
    });
  }

  /** The link to the open stop, or undefined when no tour is open. */
  get hash(): string | undefined {
    return this.current ? tourHash(this.current.tour.id, this.current.stop) : undefined;
  }

  /** Open a tour link; false when there is no such tour or stop. `keepClosed`: the map alone, without the text. */
  async openLink(link: { tour: string; item?: string }, keepClosed = false): Promise<boolean> {
    const t = await this.load(link.tour);
    const target = t && (link.item ? findStop(t, link.item)?.stop : stops(t)[0]);
    if (!t || !target) return false;
    if (keepClosed) this.d.sheet.set('peek');
    void this.apply(t, target.id, 'stop', keepClosed);
    return true;
  }

  step(by: number) {
    if (!this.current) return;
    const { tour, stop } = this.current;
    const next = stops(tour)[(findStop(tour, stop)?.index ?? 0) + by];
    if (next) void this.apply(tour, next.id, 'stop', this.d.sheet.state === 'peek');
  }

  /** Back from a card, or from the strip on a phone, to the text of the open stop. */
  reopen() {
    if (!this.current) return;
    this.d.sheet.view('tour');
    this.d.sheet.set('half');
    this.text.showStop(this.current.tour, this.current.stop, this.mapNote());
    this.syncChrome();
  }

  /** End the tour: clear its map state, go back to the globe and the normal link. */
  exit() {
    if (!this.current) return;
    const { globe, camera, sheet } = this.d;
    this.current = null;
    camera.dropFlight();
    globe.clearTour();
    this.syncChrome();
    if (sheet.viewName === 'tour' && sheet.state !== 'peek') sheet.set('peek');
    else camera.repad(sheet.state); // the date bar is back
    this.d.writeHash();
  }

  /** The bits outside the tour view that follow the tour: the Back button on cards and the peek hint. */
  syncChrome() {
    const { current } = this;
    $('back-to-tour').hidden = !(current && this.d.sheet.viewName === 'card');
    document.body.classList.toggle('touring', Boolean(current));
    $('peek-hint').hidden = Boolean(current);
    $('peek-tour').hidden = !current;
    if (!current) return;
    const { stop, index } = findStop(current.tour, current.stop)!;
    $('peek-open').textContent = `▲ ${stop.title}`;
    $<HTMLButtonElement>('peek-prev').disabled = index === 0;
    $<HTMLButtonElement>('peek-next').disabled = index === stops(current.tour).length - 1;
  }

  private loadIndex() {
    return (this.index ??= (this.d.json('tours/index.json') as Promise<TourIndexEntry[]>).catch((e) => {
      this.index = null;
      throw e;
    }));
  }

  /** A tour by id, or undefined when it is not listed, fails to load or is invalid. */
  private async load(id: string): Promise<Tour | undefined> {
    const list = await this.loadIndex().catch(() => [] as TourIndexEntry[]);
    if (!list.some((e) => e.id === id)) return undefined;
    const t = await this.d.json(`tours/${id}.json`).catch(() => undefined);
    const problems = t ? validateTour(t) : ['not loaded'];
    if (problems.length) {
      console.error(`tour ${id}`, problems);
      return undefined;
    }
    return t as Tour;
  }

  /** What the map shows for a stop: its date (which can differ from the event's) and how exact the borders are. */
  private mapNote(): string {
    const { pick, date } = this.d.view;
    const p = precisionText(pick, date);
    return `Map: ${pick.tier === 'B' ? `${formatDate(date)}, ` : ''}${p[0].toLowerCase()}${p.slice(1)}`;
  }

  /** Show a stop: date, camera, flat view, then (for the latest call only) highlight, blocs and treaty lines. */
  private async apply(t: Tour, id: string, show: 'stop' | 'tour' = 'stop', keepClosed = false) {
    const { globe, view, camera, sheet } = this.d;
    const s = findStop(t, id)?.stop;
    if (!s) return;
    const still = () => this.current?.tour === t && this.current.stop === id;
    this.d.stopPlay();
    this.d.begin();
    this.current = { tour: t, stop: id };
    this.ready = false;
    this.syncChrome(); // hides the date bar on phones, before the sheet is measured
    globe.select(undefined);
    if (keepClosed) sheet.view('tour');
    else if (sheet.viewName !== 'tour' || sheet.state === 'peek') {
      sheet.view('tour');
      sheet.set('half');
    }
    if (show === 'tour') this.text.showTour(t, id);
    else this.text.showStop(t, id);
    this.syncChrome();
    this.d.writeHash();
    globe.setFlat(s.view === 'flat');
    if (!(await camera.flyTo(s.camera, sheet, still))) return;
    // Stops say what to outline; the automatic "what changed" outline and toast only add noise here.
    const latest = await view.show(normalize(parseDate(s.date)!, this.d.today));
    if (!latest || !still()) return;
    this.text.setPrecision(this.mapNote());
    this.mark(t, s);
    await globe.setArrows((s.arrows ?? []).flatMap((a) => t.arrows?.filter((x) => x.id === a) ?? []));
    this.d.writeHash();
    this.ready = still();
  }

  /** Outline, bloc colours, places and front lines of a stop, on the borders now shown. */
  private mark(t: Tour, s: NonNullable<ReturnType<typeof findStop>>['stop']) {
    const { globe, view } = this.d;
    const { pick } = view;
    globe.setHighlight((s.highlight ?? []).map((r) => view.find(r)?.id).filter((x): x is number | string => x !== undefined));
    const colours = new Map<number | string, string>();
    if (s.blocs && t.blocs) {
      const blocOf = blocLookup(t, s.date);
      for (const f of globe.current?.features ?? []) {
        const p = f.properties!;
        if (!onMap(p, pick)) continue;
        const b = blocOf(pick.tier === 'B' ? String(p.gwcode) : placeKey({ tier: pick.tier, props: p }), p.owner && String(p.owner));
        if (b) colours.set(f.id!, b.color);
      }
    }
    globe.setBlocs(colours);
    const place = (name: string) => ({ name, at: t.places![name] });
    void globe.setMarks({
      pin: s.pin ? place(s.pin) : undefined,
      towns: (s.towns ?? []).map(place),
      fronts: (t.fronts ?? []).filter((x) => s.fronts?.includes(x.id)),
    });
  }
}
