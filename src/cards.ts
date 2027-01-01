// The card for whatever was tapped, found or linked to: a polity, an event, a capital or an early-human site.
import { $ } from './dom';
import type { Camera } from './camera';
import type { Globe, Hit } from './globe';
import { HDate, parseDate } from './dates';
import { normalize } from './timeline';
import { type CapitalRow, capitalCard } from './capitals';
import { type Presence, timelineFor, spanOnMap } from './history';
import { placeKey } from './links';
import type { Panel } from './panel';
import type { Sheet } from './sheet';
import type { TourControl } from './tour-control';
import type { View } from './view';

const TYPE: Record<string, string> = { battle: 'Battle', siege: 'Siege', treaty: 'Treaty', city: 'City founded' };

export interface CardDeps {
  globe: Globe;
  panel: Panel;
  sheet: Sheet;
  camera: Camera;
  view: View;
  tours: TourControl;
  today: HDate;
  stopPlay(): void;
  writeHash(): void;
  /** Back to the normal map, for a card about a polity on it. */
  leaveSpread(): void;
  /** The capitals (capitals.json), empty until loaded. */
  capitals(): CapitalRow[];
  /** Years each polity is on the map before 1886 (presence.json), empty until it has loaded. */
  presence(): Presence;
}

export class Cards {
  /** A card opened: what goes around it. */
  onShow: () => void = () => {};
  /** Who has held the tapped spot? */
  onSpot: (at: [number, number]) => void = () => {};
  private shown: Hit | null = null; // what the card shows, for timeline jumps and links

  constructor(private d: CardDeps) {
    const { globe, panel, sheet, camera, view, tours, today } = d;
    $('panel-close').addEventListener('click', () => {
      globe.select(undefined);
      // During a tour: ✕ on the tour ends it; ✕ on a card opened from the tour goes back to the tour.
      if (tours.current) return sheet.viewName === 'tour' ? tours.exit() : tours.reopen();
      sheet.set('peek');
      d.writeHash();
    });
    globe.onPick((hit, at) => {
      d.stopPlay();
      if (!hit) {
        if (tours.current) return; // tapping open sea keeps the tour panel
        panel.hide();
        return d.writeHash();
      }
      camera.tapped = [at.lngLat.lng, at.lngLat.lat]; // the sheet's padding then keeps the tapped spot in view
      void this.show(hit, hit.kind === 'place' && !tours.current ? camera.tapped : undefined);
    }, () => view.pick.tier, () => {
      d.stopPlay();
      return view.settle();
    });
    // Timeline chips: jump to that date and keep the same polity's card open.
    panel.onJump = async (to) => {
      const h = parseDate(to);
      if (!h || this.shown?.kind !== 'place') return;
      tours.exit();
      const from = this.shown.place;
      await view.show(normalize(h, today), { flash: true });
      // Same polity across a tier change only by name (A) or code (B); otherwise close the card.
      if (from.tier !== view.pick.tier || !this.openPlace(placeKey(from))) panel.hide();
    };
  }

  /** The key of the polity whose card is open, for the link. */
  get linkedPlace(): string | undefined {
    const open = this.shown?.kind === 'place' && !$('panel').hidden && this.d.sheet.viewName === 'card';
    return open ? placeKey((this.shown as Hit & { kind: 'place' }).place) : undefined;
  }

  /** `spot`: where it was tapped. */
  show(hit: Hit, spot?: [number, number]): Promise<void> {
    const { sheet, tours, panel } = this.d;
    panel.onSpot = spot && (() => this.onSpot(spot));
    this.shown = hit;
    if (sheet.viewName !== 'card') {
      sheet.view('card');
      sheet.set('half');
    }
    tours.syncChrome();
    this.onShow();
    return this.fill(hit).finally(this.d.writeHash); // the link includes the polity once its card is open
  }

  /**
   * Outline the polity with this key and open its card: a promise that settles once the card is filled, or undefined
   * when the borders on show do not have it.
   */
  openPlace(key: string): Promise<void> | undefined {
    const { globe, view } = this.d;
    const f = view.find(key);
    if (!f) return undefined;
    this.d.leaveSpread();
    globe.select(f.id);
    return this.show({ kind: 'place', place: { tier: view.pick.tier, props: f.properties! } });
  }

  /** Close the card and clear the outline. */
  clear() {
    this.d.panel.hide();
    this.d.globe.select(undefined);
  }

  private fill(hit: Hit): Promise<void> {
    const { panel, view, globe } = this.d;
    if (hit.kind === 'event') {
      const p = hit.props;
      return panel.showInfo(p.label, [`${TYPE[p.type] ?? 'Event'} · ${p.when}`], p.desc, p.title);
    }
    if (hit.kind === 'capital') {
      const c = capitalCard(this.d.capitals()[hit.props.city], hit.props.span);
      return panel.showInfo(c.name, c.meta, c.text, c.title);
    }
    if (hit.kind === 'spread') return panel.showSourced(hit.card);
    if (hit.kind === 'site') {
      const p = hit.props;
      return panel.showInfo(p.name, [p.when, 'Early human spread · approximate, some dates debated'], p.note, p.wiki);
    }
    const { pick } = view;
    const rows = timelineFor(hit.place, pick, this.d.presence(), pick.tier === 'B' ? globe.current : null);
    return panel.show(hit.place, pick, rows, spanOnMap(hit.place.props.NAME, this.d.presence()));
  }
}
