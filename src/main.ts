// Starts the app and connects its parts. Each part owns its own state: view.ts the date and borders, camera.ts every
// move of the map, tour-control.ts the open tour, cards.ts the open card, date-bar.ts, playback.ts, search-view.ts and
// overlays.ts their controls.
import './style.css';
import { Globe } from './globe';
import { Panel } from './panel';
import { initAbout } from './about';
import { HDate, formatDate, parseDate } from './dates';
import { Stops, changeDates, normalize } from './timeline';
import { Manifest } from './borders';
import { nameAt } from './names';
import type { CapitalRow } from './capitals';
import { Events } from './events';
import type { Presence } from './history';
import type { Row } from './search';
import { Sheet } from './sheet';
import { parseTourHash } from './tours';
import { $, shareLink, showToast } from './dom';
import { SITE, parseHash, parseQuizHash, viewHash } from './links';
import { View } from './view';
import { Camera } from './camera';
import { Cards } from './cards';
import { DateBar } from './date-bar';
import { Menu } from './menu';
import { Opening } from './opening';
import { openingFor } from './opening-day';
import { Overlays } from './overlays';
import { Playback } from './playback';
import { SearchView } from './search-view';
import { SpreadControl } from './spread-control';
import { TourControl } from './tour-control';
import { QuizControl } from './quiz-control';
import { SpotControl } from './spot-control';
import { spotFiles } from './spot';
import { ClipControl } from './clip-control';
import { Remote } from './remote';

const DATA = `${import.meta.env.BASE_URL}data`;
const now = new Date();
const today: HDate = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };

async function main() {
  const json = (f: string) => fetch(`${DATA}/${f}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(f))));
  const [manifest, entities, days] = await Promise.all([
    json('borders/index.json') as Promise<Manifest>, json('entities.json'), json('today.json').catch(() => ({})),
  ]);
  const globe = new Globe('map', DATA, new URL(`${import.meta.env.BASE_URL}fonts/`, location.href).href);
  const { map } = globe;
  const panel = new Panel(entities, (c, iso) => {
    const p = globe.ownerProps(c, iso);
    return p ? nameAt(p, iso) : undefined;
  }, DATA);
  initAbout();

  const tourLink = parseTourHash(location.hash); // read before the first render rewrites the address
  const quizLink = parseQuizHash(location.hash);
  const link = parseHash(quizLink ? '' : location.hash);
  const camera = new Camera(map);
  // Without a link to a date or a tour: the day something happened on today's date.
  const opening = link.date || tourLink ? undefined : openingFor(days, today);
  camera.start(link.cam, opening?.at);

  const stops = new Stops(changeDates(manifest));
  const rows: Promise<Row[]> = json('search.json').catch(() => []);
  // Secondary data loads after the first map is up.
  let presence: Presence = {};
  let capitals: CapitalRow[] = [];
  json('capitals.json').then((rows) => globe.setCapitals((capitals = rows))).catch((e) => console.error('capitals', e));
  const events = new Events(json);
  Promise.all([json('presence.json'), json('human.json')])
    .then(async ([p, hu]) => {
      presence = p;
      await globe.setHuman(hu);
      // Before the first states, people reaching a new place are stops as well.
      const deep = [...hu.sites, ...hu.routes].map((x: { t: number }) => ({ y: x.t })).filter((h) => h.y < manifest.states.first);
      stops.add(deep);
      bar.refresh();
      overlays.refresh(false);
    })
    .catch((e) => console.error('overlays', e));

  // The bottom sheet (phones) and the right-hand card (wide screens) are the same element.
  const sheet = new Sheet($('panel'), $('peek'), { card: $('panel-body'), search: $('view-search'), tour: $('view-tour'), spread: $('view-spread'), quiz: $('view-quiz'), spot: $('view-spot') }, (state, height) => {
    document.body.classList.toggle('sheet-full', state === 'full');
    if (state === 'peek') {
      // Closed by any route (close button, Escape, swipe, date change): clear the outline and the search state.
      globe.select(undefined);
      searchView.collapsed();
      spot.close();
      writeHash();
    }
    // Before the padding is measured: a tour hides the date bar on phones, the quiz everywhere.
    tours.syncChrome();
    quiz.syncChrome();
    camera.followSheet(state, height);
  });

  const stopPlay = () => play.stop();
  const menu = new Menu();
  const view = new View(globe, manifest, normalize(link.date ?? opening?.date ?? { y: 1914, m: 7, d: 28 }, today));
  const tours = new TourControl({ globe, view, camera, sheet, today, json, stopPlay, closeMenu: menu.close, writeHash, begin: () => spreads.close() });
  const cards = new Cards({ globe, panel, sheet, camera, view, tours, today, stopPlay, writeHash, leaveSpread: () => spreads.close(), presence: () => presence, capitals: () => capitals });
  let remote: Remote | undefined;
  const searchView = new SearchView({ rows, view, camera, cards, sheet, tours, today, stopPlay, closeMenu: menu.close });
  $('more-btn').addEventListener('click', () => searchView.close());
  const play = new Playback(view, stops, () => {
    tours.exit();
    if (!spot.at) cards.clear(); // its list goes along with the date
  });
  /** A date chosen by hand ends a tour and closes the card. */
  const setDate = (h: HDate, how?: { moving?: boolean; flash?: boolean; far?: boolean }) => {
    tours.exit();
    if (!spot.at) cards.clear();
    return view.show(h, spreads.file ? { ...how, flash: false } : how); // what changed on the map is not what is on show
  };
  const bar = new DateBar({ view, stops, today, setDate, stopPlay });
  const overlays = new Overlays(globe, view, events);
  overlays.first = opening?.kind === 'event' ? opening.key : undefined;
  const spreads = new SpreadControl({ globe, view, sheet, stops, overlays, bar, tours, today, json, stopPlay, writeHash, setDate, clearCard: () => cards.clear() });
  const quiz = new QuizControl({ globe, view, camera, sheet, cards, overlays, spreads, tours, today, json, stopPlay, closeMenu: menu.close, writeHash });
  const spot = new SpotControl({
    globe, view, sheet, camera, today, stopPlay, writeHash, files: spotFiles(manifest),
    busy: () => quiz.open || clip.isOpen || tours.current !== null, leaveSpread: () => spreads.close(),
  });
  const clip = new ClipControl({
    globe, view, camera, sheet, cards, overlays, stops, today, stopPlay, writeHash,
    plain: () => { tours.exit(); spreads.close(); },
  });
  cards.onSpot = (at) => void spot.open(at);
  sheet.onView = (name) => name !== 'spot' && spot.close();
  view.onShown = () => spot.outline();
  cards.onShow = () => quiz.syncChrome();
  const strip = opening && new Opening(opening, { view, globe, cards, camera, events });
  view.onPrecision = (text) => bar.setPrecision(spreads.line ?? overlays.note(text));
  view.onDate = (moving) => {
    bar.sync(view.date);
    if (!moving) writeHash();
    spreads.sync(moving);
    spot.sync(moving);
    overlays.refresh(moving);
    if (!quiz.open) strip?.sync();
    remote?.say();
  };
  if (new URLSearchParams(location.search).has('tv')) remote = new Remote({
    date: () => view.date,
    tour: () => tours.current && { id: tours.current.tour.id, stop: tours.current.stop },
    setDate: (h, moving) => { stopPlay(); void setDate(normalize(h, today), { moving }); },
    openTour: (tour, item, clean) => void tours.openLink({ tour, item }, clean).then(() => remote?.say()),
    step: (by) => tours.step(by),
    endTour: () => tours.exit(),
    text: (show) => (show ? tours.reopen() : tours.current && sheet.set('peek')),
  });

  /** Keep the address a shareable link to this view: date, camera and the open polity card, or the tour's stop. */
  function writeHash(): string {
    const h = quiz.hash ?? clip.hash ?? tours.hash ?? viewHash(view.date, map.getCenter(), map.getZoom(), cards.linkedPlace, spreads.file?.id, spot.at);
    try {
      history.replaceState(null, '', h);
    } catch {
      /* some embedded frames refuse history changes */
    }
    remote?.say();
    return h;
  }
  map.on('moveend', () => writeHash());

  $('share-btn').addEventListener('click', async () => {
    const url = SITE + writeHash();
    const title = `Ecumene · ${tours.current ? tours.current.tour.title : spreads.file ? `${spreads.file.title}, ${formatDate(view.date)}` : formatDate(view.date)}`;
    await shareLink({ title, url });
  });

  window.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el instanceof HTMLInputElement) return;
    if (clip.isOpen) return;
    if (quiz.open && !document.body.classList.contains('quiz-map')) return; // the date bar is hidden
    // During a tour the plain arrow keys step through it (unless the map has the focus: there they pan).
    if (tours.current && !e.shiftKey && el !== map.getCanvas() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      return tours.step(e.key === 'ArrowLeft' ? -1 : 1);
    }
    if (e.key === 'ArrowLeft' && e.shiftKey) $('prev').click();
    if (e.key === 'ArrowRight' && e.shiftKey) $('next').click();
    if (e.key === ' ' && el === document.body) { e.preventDefault(); $('play').click(); }
  });

  // Expose for debugging and automated checks.
  (window as any).hg = {
    globe, goTo: searchView.goTo, search: searchView.find, nameAt, pick: () => view.pick,
    setDate: (s: string) => setDate(normalize(parseDate(s)!, today)),
    tour: () => (tours.current ? { id: tours.current.tour.id, stop: tours.current.stop } : null),
    tourReady: () => tours.ready,
    stops: () => stops.list,
    spread: () => spreads.file?.id ?? null,
    quiz: () => quiz.state,
    quizReady: () => quiz.ready,
    spot: () => spot.at ?? null,
    clip,
  };
  await view.show(view.date);
  strip?.outline();
  // Once the first map is up: the rest of history, so that any drag finds its borders ready.
  map.once('idle', () => setTimeout(() => {
    void view.prepare().then(() => events.prepare(view.date)).catch((e) => console.warn('background loading', e));
  }, 1500));
  globe.addPhysical(
    new URL(`${import.meta.env.BASE_URL}relief/`, location.href).href,
    new URL(`${import.meta.env.BASE_URL}bathymetry/`, location.href).href
  ).catch((e) => console.warn('relief and rivers', e));
  // A tour link opens that tour at that stop; an unknown tour or stop starts normally.
  if (tourLink) {
    if (await tours.openLink(tourLink)) return;
    showToast('Tour not found');
    writeHash();
    return;
  }
  if (quizLink) return void quiz.start(quizLink);
  if (link.spread) {
    if (!(await spreads.open(link.spread))) writeHash();
    return;
  }
  if (link.spot) return void spot.open(link.spot);
  // A shared link with a polity opens its card (the link already set the camera).
  const place = link.place && (await view.keyNow(link.place, () => json('old-names.json').catch(() => ({}))));
  if (place) cards.openPlace(place);
}

// Offline cache and "Install app" for the web version only: not in dev, the Electron
// app (app://, not a secure web origin) or the Android app (Capacitor injects window.Capacitor).
if (import.meta.env.PROD && 'serviceWorker' in navigator &&
    window.isSecureContext && location.protocol.startsWith('http') && !(window as any).Capacitor) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('service worker', e));
}

main().catch((e) => {
  console.error(e);
  showToast('Failed to start: ' + e.message);
});
