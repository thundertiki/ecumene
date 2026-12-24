// The search view of the sheet: find a polity by name and jump to when it existed.
import { $, showToast } from './dom';
import type { Camera } from './camera';
import type { Cards } from './cards';
import { HDate, parseDate } from './dates';
import { type Result, type Row, search } from './search';
import type { Sheet } from './sheet';
import { normalize } from './timeline';
import type { TourControl } from './tour-control';
import type { View } from './view';

/** Centre of the largest polygon (so Russia or France with far islands centre on the main land). */
function centreOf(g: any): [number, number] | undefined {
  const polys: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let best: { a: number; c: [number, number] } | undefined;
  for (const poly of polys) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const a = (x1 - x0) * (y1 - y0);
    if (!best || a > best.a) best = { a, c: [(x0 + x1) / 2, (y0 + y1) / 2] };
  }
  return best?.c;
}

export interface SearchDeps {
  rows: Promise<Row[]>;
  view: View;
  camera: Camera;
  cards: Cards;
  sheet: Sheet;
  tours: TourControl;
  today: HDate;
  stopPlay(): void;
  closeMenu(): void;
}

export class SearchView {
  private input = $<HTMLInputElement>('search-input');
  private list = $('search-results');
  private btn = $('search-btn');

  constructor(private d: SearchDeps) {
    this.btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.isOpen) this.close();
      else this.open();
    });
    this.input.addEventListener('input', async () => this.fillList(await this.find(this.input.value)));
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') (this.list.firstElementChild as HTMLElement | null)?.click();
    });
  }

  find = async (q: string): Promise<Result[]> => search(await this.d.rows, q);

  /** Jump to when and where a result existed, and open its card. */
  goTo = async (r: Result) => {
    const { view, camera, cards, stopPlay, today } = this.d;
    stopPlay();
    const h = parseDate(r.date);
    if (!h) return;
    cards.clear();
    await view.show(normalize(h, today));
    const f = view.find(r.key);
    if (!f) return showToast(`Could not find ${r.name} on the map for that date.`);
    const c = centreOf(f.geometry);
    if (c) camera.jumpTo(c);
    await cards.openPlace(r.key);
  };

  close() {
    this.collapsed();
    if (this.isOpen) this.d.sheet.set('peek');
  }

  /** The sheet went away or shows something else. */
  collapsed() {
    this.btn.setAttribute('aria-expanded', 'false');
  }

  private get isOpen() {
    return this.d.sheet.viewName === 'search' && this.d.sheet.state !== 'peek';
  }

  private open() {
    const { sheet, tours, cards, closeMenu } = this.d;
    this.btn.setAttribute('aria-expanded', 'true');
    closeMenu();
    tours.exit();
    cards.clear();
    sheet.view('search');
    sheet.set('full');
    this.input.focus();
    this.input.select();
  }

  private fillList(found: Result[]) {
    this.list.replaceChildren();
    if (!found.length && this.input.value.trim()) {
      const li = document.createElement('li');
      li.className = 'sr-empty';
      li.textContent = 'No match';
      this.list.append(li);
    }
    for (const r of found) {
      const li = document.createElement('li');
      li.tabIndex = 0;
      li.setAttribute('role', 'option');
      li.innerHTML = '<span class="sr-name"></span><span class="sr-span"></span>';
      li.children[0].textContent = r.name;
      li.children[1].textContent = r.span;
      const go = () => { this.collapsed(); void this.goTo(r); };
      li.addEventListener('click', go);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      this.list.append(li);
    }
  }
}
