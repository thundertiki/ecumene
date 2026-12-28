// The only module that moves the map: padding that follows the sheet, a tour stop's flight, jumps to a place. Kept
// together because an ease from one of these cancels the flight of another.
import type { Map as MLMap } from 'maplibre-gl';
import { $, barSpace, phone, reducedMotion } from './dom';
import { type Padding, type SheetState, sheetPadding } from './sheet';
import { type Camera as StopCamera, zoomFor } from './tours';

const samePadding = (a: object, b: object) => (['top', 'bottom', 'left', 'right'] as const).every((k) => Math.abs((a as any)[k] - (b as any)[k]) < 1);
const paddingFor = (state: SheetState, height: number) => sheetPadding(state, height, phone.matches, barSpace(), $('panel').offsetWidth + 16);

/** A view of the map, without what an open sheet does to it. */
export interface Snapshot { center: [number, number]; zoom: number; bearing: number; pitch: number }

export class Camera {
  // While the sheet is open on a phone the map is also zoomed out a little, so the globe fits what is visible.
  private sheetZoom: { before: number; applied: number; landing: boolean } | null = null;
  // While a stop's flight runs, sheet height changes only record the padding (applied when it lands).
  private flight: { pad: Padding | null } | null = null;
  /** Tapped spot to bring into view when the sheet opens. */
  tapped: [number, number] | undefined;

  constructor(private map: MLMap) {
    // The zoom of an opening sheet is done when it gets there, or when the person zooms instead.
    map.on('moveend', () => {
      if (this.sheetZoom && Math.abs(map.getZoom() - this.sheetZoom.applied) < 0.01) this.sheetZoom.landing = false;
    });
    map.on('zoomstart', (e) => {
      if (this.sheetZoom && (e as { originalEvent?: Event }).originalEvent) this.sheetZoom.landing = false;
    });
  }

  /** The opening view: a link's camera, or the whole globe, turned to a place if there is one to see. */
  start(cam?: { center: [number, number]; zoom: number }, face?: [number, number]) {
    if (!cam && face) this.map.jumpTo({ center: [face[0], Math.max(-35, Math.min(45, face[1]))] });
    this.map.jumpTo({ padding: paddingFor('peek', 0), ...(cam ?? { zoom: this.homeZoom() }) });
  }

  /** The zoom at which the whole globe just fits the space above the date bar (slightly over the edges on phones). */
  private homeZoom(): number {
    const across = Math.min(window.innerWidth * (phone.matches ? 1.12 : 0.9), window.innerHeight - barSpace() - 90);
    const lat = (this.map.getCenter().lat * Math.PI) / 180;
    return Math.max(0.6, Math.log2((across * Math.PI * Math.cos(lat)) / 512));
  }

  /** Keep the map's centre in the middle of what the sheet leaves visible. */
  followSheet(state: SheetState, height: number) {
    const { map } = this;
    const pad = paddingFor(state, height);
    // A tour stop's flight already uses the sheet's padding; an ease here would cancel the flight.
    if (this.flight) {
      this.flight.pad = pad;
      return;
    }
    if (state === 'peek' || !phone.matches) {
      if (!this.sheetZoom && samePadding(pad, map.getPadding())) return;
      // Put the zoom back only if the person has not zoomed since the sheet opened.
      const back = this.sheetZoom && (this.sheetZoom.landing || Math.abs(map.getZoom() - this.sheetZoom.applied) < 0.05) ? { zoom: this.sheetZoom.before } : {};
      this.sheetZoom = null;
      map.easeTo({ padding: pad, ...back, duration: 300 });
      return;
    }
    // Zoom out once when the sheet opens; later height changes (summary loads, More) only move the padding, unless they
    // interrupt that zoom on its way: then they carry it on.
    this.sheetZoom ??= { before: map.getZoom(), applied: Math.max(1, map.getZoom() - 0.3), landing: true };
    map.easeTo({ padding: pad, ...(this.sheetZoom.landing && { zoom: this.sheetZoom.applied }), ...(this.tapped && { center: this.tapped }), duration: 300 });
    this.tapped = undefined;
  }

  /** Jump to a place found by search; the card that opens next adds the sheet's padding. */
  jumpTo(center: [number, number]) {
    this.map.jumpTo({ center, zoom: Math.max(2.5, Math.min(this.map.getZoom(), 4)), padding: paddingFor('peek', 0) });
  }

  /**
   * Fly to a tour stop with the sheet's padding as it will be once laid out; padding changes during the flight wait
   * for it. Resolves when the flight has started, or false when `wanted` says another stop took over.
   */
  async flyTo(c: StopCamera, sheet: { state: SheetState }, wanted: () => boolean): Promise<boolean> {
    const { map } = this;
    const flight: { pad: Padding | null } = { pad: null };
    this.flight = flight;
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    if (!wanted()) return false;
    const padding = paddingFor(sheet.state, $('panel').offsetHeight);
    map.flyTo({ center: c.center, zoom: zoomFor(c.zoom, phone.matches), bearing: c.bearing ?? 0, pitch: c.pitch ?? 0, padding, duration: reducedMotion.matches ? 0 : 1200 });
    map.once('moveend', () => {
      if (this.flight !== flight) return;
      this.flight = null;
      if (flight.pad && !samePadding(flight.pad, map.getPadding())) map.easeTo({ padding: flight.pad, duration: 300 });
    });
    return true;
  }

  /** The view as it is with the sheet closed. */
  snapshot(): Snapshot {
    const { lng, lat } = this.map.getCenter();
    return { center: [lng, lat], zoom: this.sheetZoom?.before ?? this.map.getZoom(), bearing: this.map.getBearing(), pitch: this.map.getPitch() };
  }

  /** Back to an earlier view, with the padding of the sheet as it is now. */
  restore(to: Snapshot, state: SheetState) {
    this.flight = null;
    this.sheetZoom = null;
    this.map.easeTo({ ...to, padding: paddingFor(state, $('panel').offsetHeight), duration: reducedMotion.matches ? 0 : 800 });
  }

  /** The tour ended: a flight still under way no longer holds the padding back. */
  dropFlight() {
    this.flight = null;
  }

  /** Same view, padding for the sheet as it is now (the date bar came back). */
  repad(state: SheetState) {
    this.map.easeTo({ padding: paddingFor(state, $('panel').offsetHeight), duration: 300 });
  }
}
