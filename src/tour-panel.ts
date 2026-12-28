// The tour view inside the sheet: the list of tours, a tour's sections, and one stop's text. It only draws;
// main.ts moves the map (applyStop) and decides when a tour ends.
import { formatDate, parseDate } from './dates';
import { blocsAt, stops, findStop, isSection, wikiUrl, type Tour, type TourIndexEntry, type Arrow, type Section, type Item } from './tours';

export interface TourCallbacks {
  /** Open a tour from the list. */
  open(id: string): void;
  /** Go to a stop (section intro or item): moves the map. */
  go(stopId: string): void;
}

const ICON: Record<string, string> = { battle: '⚔', event: '●', player: '◆', alliances: '⇄', text: '¶' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(cls: string, text: string, onClick: () => void, label?: string): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

function paragraphs(text: string): HTMLElement[] {
  return text.split(/\n\s*\n/).map((p) => el('p', '', p.trim()));
}

function wikiLink(title: string): HTMLElement {
  const p = el('p', 'src');
  const a = el('a', '', 'Read more on Wikipedia');
  a.href = wikiUrl(title);
  a.target = '_blank';
  a.rel = 'noopener';
  p.append(a);
  return p;
}

export class TourPanel {
  // The heading, progress line and ◀ ▶ stay put; only the text between them scrolls and is redrawn.
  private contents = button('ghost contents', '', () => this.tour && this.showTour(this.tour, this.stop), 'Contents of this tour');
  private bar = el('div', 'tour-bar');
  private body = el('div', 'tour-body');
  private prev = button('ghost', '◀ Back', () => this.step(-1), 'Previous stop');
  private next = button('primary', 'Next ▶', () => this.step(1), 'Next stop');
  private count = el('span', 'count');
  private nav = el('div', 'tour-nav');
  private title = el('h2', 'tour-title');
  private precisionEl: HTMLElement | null = null;
  private tour: Tour | null = null;
  private stop: string | undefined;

  constructor(root: HTMLElement, private cb: TourCallbacks) {
    // The sheet's own ✕ (#panel-close) ends the tour; main.ts handles it.
    const head = el('div', 'tour-head');
    head.append(this.title, this.contents);
    const track = el('div', 'tour-progress');
    track.append(this.bar);
    this.nav.append(this.prev, this.count, this.next);
    root.append(head, track, this.body, this.nav);
  }

  /** The list of tours. */
  showIndex(list: TourIndexEntry[]) {
    this.frame(null);
    this.title.textContent = 'Tours';
    const ul = el('ul', 'tour-list');
    for (const t of list) {
      const li = el('li');
      const b = button('tour-row', '', () => this.cb.open(t.id));
      b.append(el('span', 'tr-title', t.title), el('span', 'tr-meta', `${t.years} · ${t.items} stops`), el('span', 'tr-sum', t.summary));
      li.append(b);
      ul.append(li);
    }
    this.fill(ul);
  }

  /** A tour's sections and their items; `current` is marked and its section is open. */
  showTour(t: Tour, current?: string) {
    this.frame(t, current);
    const out: HTMLElement[] = [el('p', 'tour-summary', t.summary)];
    for (const s of t.sections) {
      const det = el('details', 'tour-sec');
      det.open = t.sections.length < 3 || s.id === current || s.items.some((i) => i.id === current);
      const sum = el('summary', '', s.title);
      sum.append(el('span', 'n', String(s.items.length + 1)));
      const ul = el('ul', 'tour-items');
      ul.append(this.row(s, current, 'Introduction'));
      for (const i of s.items) ul.append(this.row(i, current));
      det.append(sum, ul);
      out.push(det);
    }
    this.fill(...out);
    this.body.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  /** One stop: title, date and border precision, text, Wikipedia link. */
  showStop(t: Tour, id: string, precision = '') {
    const found = findStop(t, id);
    if (!found) return this.showTour(t);
    this.frame(t, id);
    const { stop } = found;
    const sec = isSection(stop);
    const out: HTMLElement[] = [];
    if (!sec) out.push(el('div', 'kicker', t.sections.find((s) => s.items.includes(stop as Item))!.title));
    out.push(el('h3', '', stop.title));
    const meta = el('div', 'meta');
    if (!sec) meta.append(el('div', 'when', `${ICON[(stop as Item).kind] ?? ''} ${(stop as Item).when ?? formatDate(parseDate(stop.date)!)}`.trim()));
    this.precisionEl = el('div', 'prec', precision);
    meta.append(this.precisionEl);
    out.push(meta);
    const legend = this.legend(t, stop);
    if (legend) out.push(legend);
    out.push(...paragraphs(sec ? (stop as Section).intro : (stop as Item).text));
    if (stop.arrows?.length) {
      const ul = el('ul', 'tour-items arrows');
      for (const aid of stop.arrows) {
        const a = t.arrows?.find((x) => x.id === aid);
        if (!a) continue;
        const li = el('li');
        li.append(button('tour-item', `⇄ ${a.label}`, () => this.showArrow(t, a, id)));
        ul.append(li);
      }
      out.push(ul);
    }
    if (!sec && (stop as Item).wiki) out.push(wikiLink((stop as Item).wiki!));
    this.fill(...out);
  }

  /** Border precision arrives after the borders load. */
  setPrecision(text: string) {
    if (this.precisionEl) this.precisionEl.textContent = text;
  }

  /** A treaty line's text; Back returns to the stop it came from. */
  showArrow(t: Tour, a: Arrow, from?: string) {
    const out: HTMLElement[] = [button('ghost back', '◀ Back to the stop', () => (from ? this.showStop(t, from) : this.showTour(t)))];
    out.push(el('h3', '', a.label), ...paragraphs(a.text));
    if (a.wiki) out.push(wikiLink(a.wiki));
    this.fill(...out);
    this.precisionEl = null;
  }

  private step(by: number) {
    if (!this.tour) return;
    const all = stops(this.tour);
    const to = all[all.findIndex((s) => s.id === this.stop) + by];
    if (to) this.cb.go(to.id);
  }

  private fill(...nodes: HTMLElement[]) {
    this.body.replaceChildren(...nodes);
    this.body.scrollTop = 0;
  }

  /** The fixed parts: heading, how far along, and which way ◀ ▶ can go. No tour: just the heading. */
  private frame(t: Tour | null, stop?: string) {
    this.tour = t;
    this.stop = stop;
    this.precisionEl = null;
    this.title.hidden = Boolean(t);
    this.contents.hidden = this.nav.hidden = !t;
    if (!t) return void (this.bar.style.width = '0');
    const n = stops(t).length;
    const i = stop ? findStop(t, stop)?.index ?? 0 : 0;
    this.contents.textContent = `☰ ${t.title}`;
    this.count.textContent = `${i + 1} / ${n}`;
    this.bar.style.width = `${((i + 1) / n) * 100}%`;
    this.prev.disabled = i === 0;
    this.next.disabled = i === n - 1;
  }

  /** What the colours and lines on the map mean at this stop. */
  private legend(t: Tour, stop: Section | Item): HTMLElement | null {
    const ul = el('ul', 'tour-legend');
    const entry = (cls: string, text: string, colour?: string) => {
      const li = el('li');
      const sw = el('span', cls);
      if (colour) sw.style.background = colour;
      li.append(sw, document.createTextNode(text));
      ul.append(li);
    };
    if (stop.blocs) {
      const active = new Set(blocsAt(t.blocs ?? [], stop.date).values());
      for (const b of t.blocs ?? []) if (active.has(b)) entry('sw', b.name, b.color);
      entry('sw neutral', t.rest ?? 'Neutral');
    }
    for (const f of t.fronts ?? []) if (stop.fronts?.includes(f.id)) entry('sw front', f.label);
    return ul.childElementCount ? ul : null;
  }

  private row(s: Section | Item, current?: string, label?: string): HTMLElement {
    const li = el('li');
    const icon = isSection(s) ? '§' : ICON[(s as Item).kind] ?? '';
    const b = button('tour-item', `${icon} ${label ?? (s as Item).title}`, () => this.cb.go(s.id));
    if (s.id === current) b.setAttribute('aria-current', 'true');
    li.append(b);
    return li;
  }
}
