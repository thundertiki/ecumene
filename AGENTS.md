# ecumene: pick a date, see the world's borders on a 3D globe

Free, open-source (GPL-3.0) web app; public repo (no personal paths or secrets in it). Web:
https://thundertiki.github.io/ecumene/, deployed by `.github/workflows/pages.yml` on every push to `main`;
installable offline app via `public/manifest.webmanifest` + `src/sw.js` (a template that `vite.config.ts` fills in;
registered only on http(s) web, not in Electron or Capacitor; files from `public/` stay cached by their own hash, so an
update fetches only what changed: `tests/update-check.mjs`).
The old address `/history-globe/` (the app's former name) redirects from the `thundertiki.github.io` repo,
folder `history-globe/`, so old share links keep working: don't create a repo of that name again.
Project state and Ben's next actions: Beacon project "Ecumene".

## Layout
- `src/`: Vite + TypeScript + MapLibre GL 5 (globe projection), no framework.
  - `dates.ts`: `HDate` with astronomical years (1 BC = 0). Never use JS `Date` before 1900.
  - `timeline.ts`: how exact a date is (years, months from 1500, days from 1886), `Stops` (the dates on which the map
    changes) and the scales of the ruler and the strip. `date-bar.ts` puts `date-ruler.ts`, `date-strip.ts` and the
    arrows together.
  - Moving dates: `view.show(…, { moving: true })` draws with `sweep.ts`, a layer of our own that has a whole border file on
    the graphics card (`mesh.ts`, made in `mesh-worker.ts`); `view.settle()` hands back to MapLibre's layers, which answer
    taps. `border-file.ts` reads the files for both.
  - `main.ts` only wires the parts together; each part owns its state: `view.ts` (date and borders; every date change
    goes through `show()`), `camera.ts` (the only module that moves the map), `tour-control.ts`, `cards.ts`,
    `date-bar.ts`, `playback.ts`, `search-view.ts`, `overlays.ts`, `menu.ts`. Shared: `dom.ts`, `links.ts`.
  - `spot.ts`, `spot-worker.ts`, `spot-control.ts`: who has held a spot, from all border files.
  - `clip.ts` (dates, credit), `clip-recorder.ts` (pictures to video, loaded when used), `clip-control.ts`: save a video.
  - `history.ts`: the card's timeline chips. `events.ts`: which event dots show at which zoom.
  - `opening-day.ts`, `opening.ts`: the date a visitor without a link starts on. `day-picker.ts`: hold the date.
    `capitals.ts`: capitals under their names of the time.
  - `palette.ts`: twelve inks; neighbours never share one, great powers keep theirs across datasets.
  - `borders.ts`: picks the tier for a date. `globe.ts`: map and layers. `panel.ts`: tap card. `about.ts`: credits.
  - Spreads (how something went over the world, farming first): `spreads.ts` (the file, counts, ratings), `spread-layer.ts` (land,
    front and dots, drawn by us from a grid of years), `spread-control.ts` (button, list, legend, cards). `gl.ts`: what that layer
    and `sweep.ts` share.
  - Tours: hand-written `public/data/tours/<id>.json` + `index.json`; `tours.ts` (types, checks, `#tour=` links),
    `tour-panel.ts` (sheet view), `tour-control.ts` (`apply`, `exit`). Text rules and checks: `docs/tours.md`.
  - Quiz: `quiz.ts` (questions, rounds, words), `quiz-control.ts` (a round on the map, and putting everything back). Fair questions: `pipeline/quiz.mjs`.
- `pipeline/`: builds the committed, generated `public/data/`. Script order and rules: `docs/pipeline.md`.
  Events and Wikipedia texts are kept in parts by era; read and write them only through `pipeline/parts.mjs`.
  `pipeline/spreads/` (Python) makes `public/data/spreads/`; its test ties every source to `LICENSES.md` and About.

## Data tiers (keep the About panel in sync)
- A, before 1886-01-01: Cliopatria 0.2.2 (CC BY 4.0), states by year from 3400 BC, and in the land they leave empty the peoples of
  the latest historical-basemaps snapshot (GPL-3.0), fainter; where those have nobody too, peoples drawn by hand (`pipeline/cultures.json`), from 10,000 BC on. How: `docs/pipeline.md`.
- B: CShapes 2.0 (CC BY-NC-SA 4.0), 1886-01-01 to the end of 2019, filtered by the `start`/`end` day.
- C: Natural Earth (public domain), from 2020 on, and the grey land base.

## Commands
- Linux (run with Node 24): `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci`, `npm test`, `npm run build`.
  The Windows installer is built on the Windows PC; the Android APK builds on `hub` or the PC
  (same debug signing key on both).
- `npm test` (Vitest unit tests), `npm run dev`, `npm run build`.
- Tests are for what nobody would see (wrong or missing data, broken or abused links and updates, lost saved state) and one path a main
  feature (a date shows, a tour runs, an update arrives), not looks, words or lists; most changes bring none, and a session runs only the tests
  its change touches, once, right before landing.
- `npm run check:pages` runs all page checks (`tests/*-check.mjs`) in a headless browser (Edge on Windows, Chromium
  on Linux: `tests/browser.mjs`) against its own dev server, two at a time; on `hub` as `capped npm run check:pages`,
  `-- e2e tours-ui` runs those two. They are run now and then, not for each change or release: a push deploys
  after `npm test` and the build. All of them on what is pushed: on GitHub, `gh workflow run page-checks.yml` (free, under 2 minutes, where `hub` takes 6 to 20).
  One alone, against the dev server on port 5174: `node tests/tours-ui-check.mjs links`.
- Installers (output in `release/`, git-ignored): `npm run dist:win` (Electron, NSIS x64, unsigned) and
  `npm run dist:android` (Capacitor, debug-signed APK; JDK 21 + Android SDK paths in git-ignored
  `pipeline/android-build.local.json`).
  Shells: `desktop/main.cjs` (serves `dist/` over `app://`), `android/` (Capacitor). Icons: drawn by `pipeline/icon.mjs`.
## How this repo works (description, not rules)
The only rules are the hard lines in the global core (`../agents/global-core.md`). Everything here and in
`docs/` is the current design, open to proposals.
- Layout rules (read before changing the UI): `docs/ui.md`.
- No runtime calls to other sites (it works offline): Wikipedia text and glyphs are prebuilt.
- Data licences: `public/data/LICENSES.md`. CShapes is non-commercial, so no ads or paid features.
- Say how precise the borders are wherever a date is shown.
- Ordered plan: `docs/roadmap.md`. Failed approaches: `docs/dead-ends.md`.
  Data alternatives, competitors, monetization: `docs/market-research.md`.
- Releases: follow the `hg-release` skill (version bump, Windows + Android builds,
  tag, GitHub release, README Download table).
