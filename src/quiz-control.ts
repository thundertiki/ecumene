// Runs a round of the quiz: what the map shows for a question and its answer, the text in the sheet, and putting everything
// back afterwards. Questions and words: quiz.ts. Until the answer the map has no names and does not answer taps; after it,
// closing the text leaves the map of that year to explore, with its date bar, and a strip back to the quiz.
import { $, shareLink, showToast } from './dom';
import type { Camera, Snapshot } from './camera';
import type { Cards } from './cards';
import { type HDate, formatDate, parseDate, yearLabel } from './dates';
import type { Globe } from './globe';
import { SITE, hashOf, quizHash } from './links';
import type { Overlays } from './overlays';
import { esc } from './panel';
import { type Asked, type Question, howLong, keep, otherSeed, readKept, resultText, roundFor, whyNot } from './quiz';
import type { Sheet } from './sheet';
import type { SpreadControl } from './spread-control';
import type { TourControl } from './tour-control';
import type { View } from './view';

export interface QuizDeps {
  globe: Globe;
  view: View;
  camera: Camera;
  sheet: Sheet;
  cards: Cards;
  overlays: Overlays;
  spreads: SpreadControl;
  tours: TourControl;
  today: HDate;
  json(file: string): Promise<any>;
  stopPlay(): void;
  closeMenu(): void;
  writeHash(): string;
}

/** How the app was when the quiz began. */
interface Before { date: HDate; at: Snapshot; hash: string; spread?: string }

export class QuizControl {
  private questions: Promise<Question[]> | null = null;
  private before: Before | null = null;
  private round: Asked[] = [];
  private seed = ''; // the round's: its day, or random
  private index = 0;
  private picked: (string | undefined)[] = [];
  private starting = false;
  private seq = 0;
  /** The question or answer on show is on the map. For the page check. */
  ready = false;

  constructor(private d: QuizDeps) {
    $('quiz-btn').addEventListener('click', () => void this.start());
    $('panel-close').addEventListener('click', () => {
      if (this.open && d.sheet.viewName === 'quiz') this.exit();
    });
    for (const id of ['back-to-quiz', 'quiz-reopen']) $(id).addEventListener('click', () => this.reopen());
    $('view-quiz').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.option !== undefined) this.answer(this.round[this.index].options[Number(b.dataset.option)]);
      else if (b.dataset.do === 'look') d.sheet.set('peek');
      else if (b.dataset.do === 'next') this.next();
      else if (b.dataset.do === 'again') this.begin(this.another());
      else if (b.dataset.do === 'share') void this.share();
      else if (b.dataset.do === 'exit') this.exit();
    });
  }

  get open(): boolean {
    return this.before !== null;
  }

  /** The address while the quiz is open: the view it goes back to, so that a reload does too. */
  get hash(): string | undefined {
    return this.before?.hash;
  }

  /** The question on show has not been answered: nothing may tell. */
  get asking(): boolean {
    return this.open && this.index < this.round.length && this.picked[this.index] === undefined;
  }

  /** For the page check. */
  get state() {
    return this.open ? { index: this.index, asking: this.asking, answer: this.round[this.index]?.q.a, options: this.round[this.index]?.options, year: this.round[this.index]?.q.y } : null;
  }

  /** What is around the map: no controls while a question is open, the date bar while looking around. */
  syncChrome() {
    const { sheet } = this.d;
    const text = sheet.viewName === 'quiz' && sheet.state !== 'peek';
    document.body.classList.toggle('quizzing', this.open);
    document.body.classList.toggle('quiz-map', this.open && !this.asking && !text);
    $('back-to-quiz').hidden = !(this.open && sheet.viewName === 'card');
    $('peek-quiz').hidden = !this.open;
    if (!this.open) return;
    const { q } = this.round[this.index] ?? {};
    $('quiz-reopen').textContent = this.asking ? `▲ Who ruled here in ${yearLabel(q!.y)}?` : '◀ Back to the quiz';
  }

  /** `seed`: the round of a link; else today's, and another one when that is done. */
  async start(seed?: string) {
    const { d } = this;
    if (this.open || this.starting) return;
    this.starting = true;
    d.stopPlay();
    d.closeMenu();
    let all: Question[];
    try {
      all = await (this.questions ??= d.json('quiz.json') as Promise<Question[]>);
    } catch {
      this.questions = null;
      return showToast('Could not load the quiz.');
    } finally {
      this.starting = false;
    }
    void d.view.prepare(); // the next questions are in other border files
    d.tours.exit();
    const at = d.camera.snapshot();
    d.cards.clear();
    const hash = d.writeHash();
    const spread = d.spreads.file?.id;
    d.spreads.close();
    this.before = { date: d.view.date, at, hash, spread };
    d.overlays.quiet = true;
    d.overlays.refresh(false);
    this.all = all;
    this.begin(seed ?? (readKept().day === this.today ? this.another() : this.today));
  }
  private all: Question[] = [];

  /** The seed of the round that is the same for everyone today. */
  private get today(): string {
    return hashOf(this.d.today);
  }

  private another(): string {
    return otherSeed(this.all, [...roundFor(this.all, this.today), ...this.round].map((r) => r.q));
  }

  /** The day of the round on show, when it is the round of a day. */
  private get day(): string | undefined {
    const day = /^\d{4}-\d\d-\d\d$/.test(this.seed) ? parseDate(this.seed) : undefined;
    return day ? formatDate(day) : undefined;
  }

  private get title(): string {
    return this.seed === this.today ? 'Today’s round' : this.day ? `Round of ${this.day}` : 'Another round';
  }

  private share(): Promise<void> {
    return shareLink({ title: 'Ecumene quiz', text: resultText(this.round, this.picked, this.day), url: SITE + quizHash(this.seed) });
  }

  private begin(seed: string) {
    this.seed = seed;
    this.round = roundFor(this.all, seed);
    this.picked = [];
    this.index = 0;
    void this.ask();
    void this.check(this.round);
  }

  /** Every map of a round has to be at hand: offline, before the app has fetched them all, a question would stand over another year. */
  private async check(round: Asked[]) {
    try {
      await Promise.all(round.map(({ q }) => this.d.view.load(this.dateOf(q))));
    } catch {
      if (this.round !== round || !this.open) return;
      this.exit();
      showToast('The quiz needs maps that are not on this device yet. Connect once and wait a moment.');
    }
  }

  private next() {
    if (this.asking) return;
    this.index++;
    if (this.index < this.round.length) return void this.ask();
    this.finish();
  }

  /** Put a question on the map: its year without names, and the pin. */
  private async ask() {
    const { globe, camera, sheet, view } = this.d;
    const seq = ++this.seq;
    const { q } = this.round[this.index];
    this.ready = false;
    globe.setNames(false);
    globe.taps = false;
    globe.select(undefined);
    globe.setHighlight([]);
    this.show();
    const still = () => seq === this.seq;
    void globe.setMarks({ pin: { name: q.city, at: q.at }, towns: [], fronts: [] });
    if (!(await camera.flyTo({ center: q.at, zoom: 3 }, sheet, still))) return;
    await view.show(this.dateOf(q));
    if (still()) this.ready = true;
  }

  private dateOf(q: Question): HDate {
    return q.y < 1886 ? { y: q.y } : { y: q.y, m: 7, d: 1 };
  }

  private answer(name: string) {
    if (!this.asking) return;
    this.picked[this.index] = name;
    void this.reveal();
  }

  /** The answer: names, the state outlined, and why. */
  private async reveal() {
    const { globe } = this.d;
    const seq = ++this.seq;
    this.ready = false;
    this.show();
    $('view-quiz').querySelector<HTMLElement>('[data-do=next]')?.focus({ preventScroll: true });
    // Answered before the borders were there: names wait for them.
    if (!(await this.back(() => seq === this.seq))) return;
    globe.setNames(true);
    globe.taps = true;
    this.ready = true;
  }

  /** The map of the question's year with its answer outlined. False when something else took over. */
  private async back(still: () => boolean): Promise<boolean> {
    const { globe, view } = this.d;
    const { q } = this.round[this.index];
    globe.select(undefined);
    await view.show(this.dateOf(q));
    if (!still()) return false;
    const f = globe.shapeAt(q.at, view.pick);
    globe.setHighlight(f === undefined ? [] : [f]);
    return true;
  }

  /** Back to the text of the quiz, from the map or a card. */
  private reopen() {
    if (!this.open) return;
    const { camera, sheet } = this.d;
    const looked = !this.asking && this.index < this.round.length;
    this.show();
    if (!looked) return;
    const seq = ++this.seq;
    const still = () => seq === this.seq;
    void camera.flyTo({ center: this.round[this.index].q.at, zoom: 3 }, sheet, still);
    void this.back(still);
  }

  private show() {
    const { sheet } = this.d;
    const box = $('view-quiz');
    box.innerHTML = this.index < this.round.length ? this.asking ? this.questionHtml() : this.answerHtml() : this.scoreHtml();
    sheet.view('quiz');
    this.syncChrome(); // before the sheet is measured: the date bar goes
    sheet.set('half');
    box.querySelector('.quiz-body')!.scrollTop = 0;
  }

  private get score(): number {
    return this.round.filter((r, i) => this.picked[i] === r.q.a).length;
  }

  private head(): string {
    const dots = this.round.map((r, i) => {
      const p = this.picked[i];
      return `<i class="${p === undefined ? (i === this.index ? 'now' : '') : p === r.q.a ? 'right' : 'wrong'}"></i>`;
    }).join('');
    const n = Math.min(this.index + 1, this.round.length);
    return `<div class="quiz-head"><span>${this.title} · ${n} of ${this.round.length}</span><span class="quiz-dots" aria-hidden="true">${dots}</span></div>`;
  }

  private questionHtml(): string {
    const { q, options } = this.round[this.index];
    return `${this.head()}
      <div class="quiz-body">
        <h2>Who ruled here in ${yearLabel(q.y)}?</h2>
        <p class="quiz-where">The pin is on ${esc(q.city)}, in ${esc(q.land)} today</p>
      </div>
      <div class="quiz-options">${options.map((o, i) => `<button type="button" data-option="${i}">${esc(o)}</button>`).join('')}</div>`;
  }

  private answerHtml(): string {
    const { q } = this.round[this.index];
    const picked = this.picked[this.index]!;
    const right = picked === q.a;
    const link = q.title && `https://en.wikipedia.org/wiki/${encodeURIComponent(q.title.replace(/ /g, '_'))}`;
    return `${this.head()}
      <div class="quiz-body">
        <div role="status">
          <p class="quiz-verdict ${right ? 'right' : 'wrong'}">${right ? '✓ Right' : `✗ Not ${esc(picked)}`}</p>
          ${right ? '' : `<p>${esc(whyNot(q, picked))}</p>`}
          <h2>${esc(q.a)}</h2>
        </div>
        <p>${esc(howLong(q))} ${esc(q.fact ?? '')}</p>
        ${link ? `<p class="src">From Wikipedia, shortened: <a href="${esc(link)}" target="_blank" rel="noopener">${esc(q.title!)}</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>)</p>` : ''}
      </div>
      <div class="quiz-nav">
        <button type="button" data-do="look">Look around here</button>
        <button type="button" class="primary" data-do="next">${this.index + 1 < this.round.length ? 'Next' : 'See the score'}</button>
      </div>`;
  }

  private finish() {
    const { globe } = this.d;
    this.seq++;
    const { score } = this;
    const kept = readKept();
    const daily = this.seed === this.today;
    const again = daily && kept.day === this.today; // opened once more from a link: the answers are known
    this.record = !again && score > kept.best;
    if (!again) keep({ ...kept, best: Math.max(kept.best, score), ...(daily && { day: this.today, score }) });
    globe.setHighlight([]);
    void globe.setMarks({ towns: [], fronts: [] });
    this.show();
    this.ready = true;
  }
  private record = false;

  private scoreHtml(): string {
    const { score, round } = this;
    const rows = round.map(({ q }, i) => {
      const right = this.picked[i] === q.a;
      return `<li><b class="${right ? 'right' : 'wrong'}" aria-label="${right ? 'Right' : 'Wrong'}">${right ? '✓' : '✗'}</b><span>${esc(q.a)}</span><small>${esc(q.city)}, ${yearLabel(q.y)}</small></li>`;
    }).join('');
    const { best } = readKept();
    return `<div class="quiz-head"><span>${this.title}</span></div>
      <div class="quiz-body">
        <div class="quiz-score"><h2>${score} of ${round.length} right</h2><button type="button" data-do="share">Share result</button></div>
        <p class="quiz-where">${this.record ? 'Your best round so far' : `Your best round: ${best} of ${round.length}`}</p>
        <ul class="quiz-rows">${rows}</ul>
      </div>
      <div class="quiz-nav">
        <button type="button" data-do="exit">Back to the map</button>
        <button type="button" class="primary" data-do="again">Another round</button>
      </div>`;
  }

  /** End the quiz: the date, the view and everything on the map as they were. */
  exit() {
    const { before } = this;
    if (!before) return;
    const { globe, camera, sheet, view, overlays, spreads, cards } = this.d;
    this.seq++;
    this.before = null;
    this.round = [];
    this.ready = false;
    camera.dropFlight();
    globe.setNames(true);
    globe.taps = true;
    globe.setHighlight([]);
    void globe.setMarks(null);
    overlays.quiet = false;
    cards.clear();
    sheet.view('card');
    sheet.set('peek');
    this.syncChrome(); // the date bar is back before the view is measured
    void view.show(before.date).then(() => {
      if (before.spread && !this.open && view.date === before.date) void spreads.open(before.spread);
    });
    camera.restore(before.at, sheet.state);
  }
}
