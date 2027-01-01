// Info card for a tapped place: name at that date, what the dataset knows, and a live Wikipedia summary.
import type { Place, SourcedCard } from './globe';
import { HDate, formatDate, yearLabel } from './dates';
import type { Pick } from './borders';
import { nameAt, nameList } from './names';
import type { Row } from './history';
import { Rulers, rulerLines } from './rulers';

type Entities = Record<string, { title: string; qid: string | null }>;

const FLAG_RE = /\b(flag|flagge|bandeira|bandera|drapeau|vlag|ensign|pennant|standard|banner|gonfalon)\b/i;
const COAT_RE = /\b(coat of arms|coa|emblem|seal|arms|heraldic|blason|escudo|wappen|crest|insignia|tamga)\b/i;

/** Tell flags and coats of arms apart from photos by their Wikimedia file name so cards never crop a flag. */
export function thumbKind(url: string): 'flag' | 'coat' | 'photo' {
  const file = url.split('/').pop()?.split('?')[0] ?? '';
  let decoded = file;
  try { decoded = decodeURIComponent(file); } catch { /* leave as-is */ }
  const clean = decoded.replace(/[_-]/g, ' ');
  if (FLAG_RE.test(clean)) return 'flag';
  if (COAT_RE.test(clean)) return 'coat';
  return 'photo';
}

const PRECISION = ['', 'precise', 'moderately precise', 'approximate'];
const STATUS: Record<string, string> = {
  colony: 'Colony', occupied: 'Occupied', mandate: 'Mandate', protectorate: 'Protectorate',
};
export const esc = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const isoDate = (s: string): HDate => {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
};

interface Page { e: string; t?: string; u?: string }
/** The index of the summaries, which are kept in parts by era (`data/wiki/`, pipeline/parts.mjs). */
interface Wiki {
  qids: Record<string, string>;
  parts: Record<string, string[]>;
  part: Map<string, string>; // title -> the part that has it
}
// Summaries are fetched at build time (pipeline/summaries.mjs), so the app makes no calls to other sites.
let wiki: Promise<Wiki> | null = null;
function loadWiki(dataRoot: string): Promise<Wiki> {
  wiki ??= fetch(`${dataRoot}/wiki/index.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('wiki'))))
    .then((w: Wiki) => ({ ...w, part: new Map(Object.entries(w.parts).flatMap(([p, titles]) => titles.map((t) => [t, p] as const))) }))
    .catch(() => ((wiki = null), { qids: {}, parts: {}, part: new Map() }));
  return wiki;
}

const wikiParts = new Map<string, Promise<Record<string, Page>>>();
function loadPart(dataRoot: string, part: string): Promise<Record<string, Page>> {
  let p = wikiParts.get(part);
  if (!p) {
    p = fetch(`${dataRoot}/wiki/${part}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(part))))
      .catch(() => (wikiParts.delete(part), {}));
    wikiParts.set(part, p);
  }
  return p;
}

let restAsked = false;
/** Once a card has its text: the other parts, one after the other, so that every card also works offline. */
async function loadRest(dataRoot: string) {
  if (restAsked) return;
  const parts = Object.keys((await loadWiki(dataRoot)).parts);
  restAsked = parts.length > 0;
  for (const p of parts) await loadPart(dataRoot, p);
}

interface Eras {
  eras: Record<string, [number, string, string | null][]>;
  history: Record<string, string>;
}
let eras: Promise<Eras> | null = null;
function loadEras(dataRoot: string): Promise<Eras> {
  eras ??= fetch(`${dataRoot}/eras.json`)
    .then((r) => (r.ok ? r.json() : { eras: {}, history: {} }))
    .catch(() => ((eras = null), { eras: {}, history: {} }));
  return eras;
}

// Rulers and capitals are prebuilt from Wikidata (pipeline/rulers.mjs).
let rulers: Promise<Rulers> | null = null;
function loadRulers(dataRoot: string): Promise<Rulers> {
  rulers ??= fetch(`${dataRoot}/rulers.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ((rulers = null), {}));
  return rulers;
}

/** The article of each of Cliopatria's states: name -> [from year, title, Wikidata id] (pipeline/states.mjs). */
type States = Record<string, [number, string, string | null][]>;
let states: Promise<States> | null = null;
function loadStates(dataRoot: string): Promise<States> {
  states ??= fetch(`${dataRoot}/states.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ((states = null), {}));
  return states;
}

interface Card {
  name: string;
  meta: string[];
  lookups: string[]; // names to try against the entity table, best first
  qid?: string;
}

/** Turn a tapped feature into what the card shows. Exported for tests. */
export function describe(place: Place, pick: Pick, ownerName: (code: string, iso: string) => string | undefined): Card {
  const p = place.props;
  if (pick.at !== undefined) {
    const meta = p.SUBJECTO ? [`Part of ${esc(p.SUBJECTO)}`] : [];
    meta.push(p.snap === undefined
      ? `These borders: ${p.start === p.end ? yearLabel(p.start) : `${yearLabel(p.start)} – ${yearLabel(p.end)}`}`
      : p.drawn ? 'Rough area, drawn from archaeology, languages and written sources' : `Approximate area, from a map of c. ${yearLabel(p.snap)}`);
    return { name: p.NAME, meta, lookups: [p.NAME, p.SUBJECTO].filter(Boolean) };
  }
  if (place.tier === 'A') {
    const meta: string[] = [];
    if (p.SUBJECTO && p.SUBJECTO !== p.NAME) meta.push(`Part of ${esc(p.SUBJECTO)}`);
    meta.push(
      `Borders as of c. ${yearLabel(pick.snapshotYear!)} (snapshot)` +
        (p.BORDERPRECISION ? `, ${PRECISION[p.BORDERPRECISION]}` : '')
    );
    return { name: p.NAME, meta, lookups: [p.NAME, p.SUBJECTO].filter(Boolean) };
  }
  if (place.tier === 'B') {
    const iso = pick.iso!;
    const name = nameAt(p, iso);
    const meta: string[] = [];
    const st = STATUS[p.status];
    if (st) {
      const owner = p.owner ? ownerName(String(p.owner), iso) : undefined;
      meta.push(owner && owner !== name ? `${st} of ${esc(owner)}` : st);
    }
    if (p.capname) meta.push(`Capital: ${esc(p.capname)}`);
    meta.push(`These borders: ${formatDate(isoDate(p.start))} – ${formatDate(isoDate(p.end))}`);
    const names = [...new Set(nameList(p).map(([, n]) => n))];
    if (names.length > 1) meta.push(`Also known in this period as: ${names.filter((n) => n !== name).map(esc).join(', ')}`);
    if (p.country_name !== name) meta.push(`Modern state: ${esc(p.country_name)}`);
    return { name, meta, lookups: [name, p.country_name] };
  }
  const meta: string[] = ['Present-day borders'];
  if (p.sov && p.sov !== p.name) meta.unshift(`Part of ${esc(p.sov)}`);
  return { name: p.name, meta, lookups: [p.name], qid: p.qid };
}

/** A card with no article still says where its name and shape come from, and when the map has it. */
function plainText(name: string, place: Place, pick: Pick, span?: [number, number]): string {
  if (place.tier === 'B') return `The map has ${name} from CShapes, a research dataset of states and colonies since 1886.`;
  if (place.tier === 'C') return `The map has ${name} from Natural Earth's present-day borders.`;
  const p = place.props;
  const when = span && (span[0] === span[1] ? `in ${yearLabel(span[0])}` : `from ${yearLabel(span[0])} to ${yearLabel(span[1])}`);
  const source = p.snap === undefined && pick.at !== undefined ? 'Cliopatria, a dataset of states through history'
    : p.drawn && p.snap === undefined ? 'a rough outline drawn for this map'
    : 'historical-basemaps, an open set of maps of the past';
  return `The map shows ${name} here${when ? ` ${when}` : ''}. The name comes from ${source}, and no Wikipedia article has been matched to it.`;
}

export class Panel {
  private el = document.getElementById('panel')!;
  private body = document.getElementById('panel-body')!;
  private token = 0;
  private year: number | undefined; // chosen date's year, for rulers and capitals; unset for events and sites
  private plain = ''; // what the map knows of the tapped place, for a name with no article

  constructor(
    private entities: Entities,
    private ownerName: (code: string, iso: string) => string | undefined,
    private dataRoot: string
  ) {
    document.getElementById('panel-close')!.addEventListener('click', () => this.hide());
  }

  hide() {
    this.el.hidden = true;
    this.el.classList.remove('expanded');
    this.token++;
  }

  // Compact card: name, key facts and a 3-line summary beside a small thumbnail, so the map stays visible.
  // "More" expands the summary in place.
  /** Called with a date when a timeline chip is tapped. */
  onJump: (date: string) => void = () => {};
  /** The card is for a tapped spot: what its button for who held the spot does. */
  onSpot: (() => void) | undefined;

  async show(place: Place, pick: Pick, rows: Row[] = [], span?: [number, number]) {
    this.year = pick.year;
    const card = describe(place, pick, this.ownerName);
    this.plain = plainText(card.name, place, pick, span);
    // Old maps often just say "Egypt": use the period's article (New Kingdom, Mamluk Sultanate...) for the
    // chosen date, or "History of Egypt" before 1800 when no period is listed, never the modern country.
    if (place.tier !== 'C') {
      const state = pick.at !== undefined && place.props.snap === undefined;
      const [er, w, st] = await Promise.all([loadEras(this.dataRoot), loadWiki(this.dataRoot), state ? loadStates(this.dataRoot) : undefined]);
      if (st) {
        // Cliopatria links each state to its article; a modern country's gives way to its history here too.
        const [, title, qid] = st[card.name]?.filter(([from]) => from <= pick.year).pop() ?? [];
        const past = title && pick.year < 1800 && Object.values(w.qids).includes(title) ? er.history[title] : undefined;
        return this.render(card.name, card.meta, rows, [], past ? undefined : qid ?? undefined, undefined, past ?? title);
      }
      const era = (er.eras[card.name] ?? []).filter(([from]) => from <= pick.year).pop();
      if (era?.[2]) {
        const meta = era[1] !== card.name ? [`Shown on the map as ${esc(card.name)}`, ...card.meta] : card.meta;
        return this.render(era[1], meta, rows, [], undefined, undefined, era[2]);
      }
      const title = card.lookups.map((n) => this.entities[n]?.title).find(Boolean);
      const modern = title && Object.values(w.qids).includes(title);
      if (modern && pick.year < 1800 && er.history[title!]) {
        return this.render(card.name, card.meta, rows, [], undefined, undefined, er.history[title!]);
      }
    }
    return this.render(card.name, card.meta, rows, card.lookups, card.qid);
  }

  /** Card for an event or an early-human site: its own text, plus Wikipedia when the summary was prebuilt. */
  async showInfo(name: string, meta: string[], text: string, wikiTitle?: string) {
    this.year = undefined;
    this.plain = '';
    return this.render(name, meta, [], wikiTitle ? [wikiTitle] : [], undefined, text, wikiTitle);
  }

  /** Card for a dated place or the land of a subject of Spreads: all of it is in its own file. */
  async showSourced(card: SourcedCard) {
    this.token++;
    this.el.classList.remove('expanded');
    this.body.innerHTML = `
      <div class="head"><div class="titles">
        <h2>${esc(card.name)}</h2>
        <div class="meta">${card.meta.map((m) => `<div>${esc(m)}</div>`).join('')}</div>
      </div></div>
      ${card.text ? `<p class="own">${esc(card.text)}</p>` : ''}
      <p class="src">${card.source}</p>`;
    this.el.hidden = false;
    this.el.scrollTop = 0;
  }

  private async render(
    name: string, meta: string[], rows: Row[], lookups: string[], qid?: string, text?: string, directTitle?: string
  ) {
    const t = ++this.token;
    this.el.classList.remove('expanded');
    const chips = rows.map((r) => `
      <div class="tl"><div class="tl-title">${esc(r.title)}</div><div class="chips">${r.chips
        .map((c) => `<button type="button" class="chip${c.current ? ' on' : ''}" data-date="${esc(c.date)}"
          ${c.current ? 'aria-current="true"' : ''}>${esc(c.label)}</button>`)
        .join('')}</div></div>`).join('');
    this.body.innerHTML = `
      <div class="head">
        <div class="titles">
          <h2>${esc(name)}</h2>
          <div class="meta">${meta.map((m) => `<div>${m}</div>`).join('')}</div>
        </div>
      </div>
      ${chips}
      ${this.onSpot ? '<button type="button" class="more ask-spot">Who has held this spot?</button>' : ''}
      <div id="wiki"><p class="src">Loading…</p></div>`;
    this.body.querySelectorAll<HTMLButtonElement>('.chip').forEach((b) =>
      b.addEventListener('click', () => this.onJump(b.dataset.date!))
    );
    this.body.querySelector('.ask-spot')?.addEventListener('click', () => this.onSpot?.());
    // Show the current chip in each row without the user scrolling sideways.
    this.body.querySelectorAll<HTMLElement>('.chip.on').forEach((c) => c.scrollIntoView({ block: 'nearest', inline: 'center' }));
    this.el.hidden = false;
    this.el.scrollTop = 0;

    // Wikipedia article: Natural Earth's QID first (exact), else the build-time name table, else a given title.
    const w = await loadWiki(this.dataRoot);
    let title: string | null = qid ? w.qids[qid] ?? null : null;
    for (const n of lookups) if (!title && this.entities[n]) title = this.entities[n].title;
    title ??= directTitle ?? null;
    // Ruler and capital on the chosen date, once the polity's Wikidata item is known.
    const item = qid ?? lookups.map((n) => this.entities[n]?.qid).find(Boolean) ??
      Object.values(this.entities).find((e) => e.title === title)?.qid;
    const year = this.year;
    if (item && year !== undefined) {
      loadRulers(this.dataRoot).then((r) => {
        if (t !== this.token) return;
        const metaEl = this.body.querySelector('.meta');
        const has = metaEl?.textContent?.includes('Capital:');
        for (const l of rulerLines(r[item], year)) {
          if (l.label === 'Capital' && has) continue; // CShapes already gave the capital
          metaEl?.insertAdjacentHTML('beforeend', `<div>${l.label}: ${esc(l.text)}</div>`);
        }
      });
    }
    const part = title ? w.part.get(title) : undefined;
    const s = part ? (await loadPart(this.dataRoot, part))[title!] : undefined;
    void loadRest(this.dataRoot);
    if (t !== this.token) return; // a newer tap replaced this one

    const wiki = document.getElementById('wiki')!;
    if (text !== undefined && !s) {
      // Event or site without a prebuilt summary: its own text and a link.
      const href = directTitle
        ? `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(directTitle)}`
        : `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(name)}`;
      wiki.innerHTML = `${text ? `<p class="summary">${esc(text)}</p>` : ''}
        <p class="src"><a href="${href}" target="_blank" rel="noopener">Read more on Wikipedia</a></p>`;
      return;
    }
    if (!s) {
      const q = encodeURIComponent(name);
      wiki.innerHTML = `${this.plain ? `<p class="own">${esc(this.plain)}</p>` : ''}
        <p class="src"><a href="https://en.wikipedia.org/w/index.php?search=${q}" target="_blank" rel="noopener">Search Wikipedia</a></p>`;
      return;
    }
    // Thumbnails come from Wikimedia; where that host is blocked or offline the image is simply removed.
    if (s.t) {
      const kind = thumbKind(s.t);
      const cls = kind === 'photo' ? 'thumb' : `thumb thumb-${kind}`;
      this.body.querySelector('.head')!.insertAdjacentHTML(
        'afterbegin',
        `<img class="${cls}" src="${esc(s.t)}" alt="" loading="lazy" onerror="this.remove()">`
      );
    }
    const link = s.u ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title!.replace(/ /g, '_'))}`;
    wiki.innerHTML = `<p class="summary">${esc(s.e)}</p>
      <button type="button" class="more" aria-expanded="false">More</button>
      <p class="src">From Wikipedia: <a href="${esc(link)}" target="_blank" rel="noopener">${esc(title!)}</a>
      (CC BY-SA 4.0). Describes the entity overall, not only this date.</p>`;
    const more = wiki.querySelector<HTMLButtonElement>('.more')!;
    const summary = wiki.querySelector<HTMLElement>('.summary')!;
    // Hide "More" when the summary already fits in the clamped lines.
    requestAnimationFrame(() => {
      if (summary.scrollHeight <= summary.clientHeight + 2) more.hidden = true;
    });
    more.addEventListener('click', () => {
      const open = this.el.classList.toggle('expanded');
      more.textContent = open ? 'Less' : 'More';
      more.setAttribute('aria-expanded', String(open));
    });
  }
}
