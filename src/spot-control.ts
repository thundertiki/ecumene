// "Who has held this spot?": a long press, a right click, or the button on a country's card. The list in the sheet, the ring on
// the map, and the line of the date on show. Finding the answer: spot.ts.
import { $, showToast } from './dom';
import type { Camera } from './camera';
import { type HDate, parseDate, yearLabel } from './dates';
import type { Globe } from './globe';
import { esc } from './panel';
import type { Sheet } from './sheet';
import { type Piece, type SpotFile, during, joinPieces, lastYear } from './spot';
import SpotWorker from './spot-worker?worker&inline';
import { normalize, yearOf } from './timeline';
import type { View } from './view';

export interface SpotDeps {
  globe: Globe;
  view: View;
  sheet: Sheet;
  camera: Camera;
  files: SpotFile[];
  today: HDate;
  stopPlay(): void;
  writeHash(): void;
  /** A tour or the quiz has the map: no answer then. */
  busy(): boolean;
  leaveSpread(): void;
}

const degrees = ([lng, lat]: [number, number]) =>
  `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(1)}° ${lng < 0 ? 'W' : 'E'}`;

export class SpotControl {
  /** The spot whose list is open. */
  at: [number, number] | undefined;
  private list: Piece[] = [];
  private worker: Worker | null = null;
  private seq = 0;

  constructor(private d: SpotDeps) {
    d.globe.onHold((lngLat) => void this.open([lngLat.lng, lngLat.lat]));
    $('view-spot').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-row]');
      if (!b) return;
      const p = this.list[Number(b.dataset.row)];
      d.stopPlay();
      void d.view.show(normalize(parseDate(p.date)!, d.today));
    });
  }

  async open(at: [number, number]) {
    const { d } = this;
    if (d.busy()) return;
    d.stopPlay();
    d.leaveSpread();
    const seq = ++this.seq;
    at = [Math.round((((at[0] + 540) % 360) - 180) * 100) / 100, Math.round(at[1] * 100) / 100];
    this.at = at;
    this.list = [];
    d.globe.select(undefined);
    d.globe.setSpot(at);
    $('view-spot').innerHTML = `<h2>Who has held this spot</h2><p class="meta">${degrees(at)}</p><p class="src" role="status">Looking through all the maps…</p>`;
    d.camera.tapped = at; // stays in view beside the sheet
    d.sheet.view('spot');
    d.sheet.set('half');
    d.writeHash();
    try {
      const found = await this.find(seq, at);
      if (seq !== this.seq) return;
      this.list = joinPieces(found);
    } catch (e) {
      if (seq !== this.seq) return;
      console.warn('spot', e);
      d.sheet.set('peek');
      return showToast('This needs maps that are not on this device yet. Connect once and wait a moment.');
    }
    this.render(at);
    this.sync();
    this.outline();
  }

  /** The sheet shows something else, or nothing. */
  close() {
    if (!this.at) return;
    this.at = undefined;
    this.list = [];
    this.seq++;
    this.d.globe.setSpot(undefined);
    this.d.globe.setHighlight([]);
  }

  /** The date changed: mark who is there now. */
  sync(moving = false) {
    if (!this.at) return;
    if (moving) this.d.globe.setHighlight([]); // outlines belong to the borders at rest
    const { date } = this.d.view;
    for (const b of $('view-spot').querySelectorAll<HTMLElement>('[data-row]')) {
      const on = during(this.list[Number(b.dataset.row)], date);
      if (on === (b.getAttribute('aria-current') === 'true')) continue;
      b.setAttribute('aria-current', String(on));
      if (on) b.scrollIntoView({ block: 'nearest' });
    }
  }

  /** The borders of the date are on the map: outline who holds the spot. */
  outline() {
    const { globe, view } = this.d;
    if (!this.at) return;
    const id = globe.shapeAt(this.at, view.pick) ?? globe.shapeAt(this.at, view.pick, true);
    globe.setHighlight(id === undefined ? [] : [id]);
  }

  private find(id: number, at: [number, number]): Promise<Piece[]> {
    this.worker ??= new SpotWorker();
    const { worker } = this;
    return new Promise((done, fail) => {
      const heard = ({ data }: MessageEvent) => {
        if (data.id !== id) return;
        worker.removeEventListener('message', heard);
        if (data.error) fail(new Error(data.error));
        else done(data.found);
      };
      worker.addEventListener('message', heard);
      worker.addEventListener('error', (e) => fail(new Error(e.message)), { once: true });
      worker.postMessage({ id, at, files: this.d.files.map((f) => ({ ...f, url: this.d.globe.urlOf(f.file) })) });
    });
  }

  private render(at: [number, number]) {
    const now = yearOf(this.d.today);
    const rows = this.list.map((p, i) => {
      const [a, b] = [Math.floor(p.from), lastYear(p)];
      const years = p.to > now ? `${yearLabel(a)} – now` : a === b ? yearLabel(a) : `${yearLabel(a)} – ${yearLabel(b)}`;
      const notes = [...(p.of ? [`Part of ${esc(p.of)}`] : []), ...(p.people ? ['People or culture, rough area'] : [])];
      return `<li><button type="button" class="ghost spot-row${p.people ? ' people' : ''}" data-row="${i}"><b>${esc(p.name)}</b><span>${years}</span>${notes.length ? `<small>${notes.join(' · ')}</small>` : ''}</button></li>`;
    }).join('');
    const states = this.list.filter((p) => !p.people);
    $('view-spot').innerHTML = `<h2>Who has held this spot</h2>
      <p class="meta">${degrees(at)}${states.length ? ` · ${new Set(states.map((p) => p.name)).size} states on this map` : ''}</p>
      ${rows ? `<div class="spot-list"><ul class="spot-rows">${rows}</ul><p class="src">As this map has it. Borders before 1886 are approximate: close to one, the answer can be a neighbour. Years that are missing have nobody on the map.</p></div>` : '<p>Nobody is on the map here at any date.</p>'}`;
  }
}
