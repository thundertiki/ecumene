# Better borders before 1886: Cliopatria's states, the snapshots' peoples

Ben chose this on 2026-12-24 after seeing the maps side by side. Why, and the numbers: `docs/market-research.md` 6 and 10.

## Goal
Before 1886 the map shows the states of the chosen year (Cliopatria, CC BY 4.0). Where Cliopatria is empty, it shows the
peoples and cultures of the nearest earlier snapshot (historical-basemaps), visibly fainter. From 1886 on nothing changes.

## Facts
- Data: v0.2.2, https://zenodo.org/records/24518977 (300 MB zip). v0.2.1, which the probes ran on, is on `hub` in the main
  checkout's git-ignored `pipeline/raw/cliopatria/`. Hub's disk is nearly full: extract only the polities file.
- Fields: `Name, FromYear, ToYear, Wikipedia, Wikidata, MemberOf, Components`. There is no year 0, so -1 is probably 1 BC: check
  against a known date before converting (`HDate` has 1 BC = 0).
- Leave out names in brackets ("(British Empire)"): they repeat an empire's parts. `MemberOf` gives the shared colour.
- About 450 different change years before 1886. All eras simplified to 5% made 16 MB in one file; tier A is 5 MB now.
- `pipeline/probes/compare-borders.mjs` draws the target look ("combined"): a snapshot shape stays when states cover at most
  30% of it, at 45% opacity. That rule also keeps some states Cliopatria lacks (Axum in 750, Canada in 1860), which is
  usually right but can leave a dead state standing: list those and settle them in an override file.

## Suggested steps
1. Pipeline: fetch, clean, simplify, and split by era into files filtered by `start` and `end` year, the way CShapes works
   by day. Work out ahead of time which snapshot shapes show in which years, so the app only filters.
2. App: `borders.ts` (pick and precision text: "Borders in 1250", and "peoples: approximate, c. 1200"), `globe.ts` (fainter
   style), `view.ts` (Next change goes year by year), `changes.ts`, `history.ts`, `panel.ts`, `links.ts`.
3. Names: use Cliopatria's Wikipedia links for cards. Run `search.mjs`, `entities*.mjs`, `eras.mjs` and `summaries.mjs`
   again; old share links and the tours name places by snapshot name (`tests/tours-data.test.mjs` finds the tours' ones).
4. Credits: `public/data/LICENSES.md`, `src/about.ts`, "Data tiers" in `AGENTS.md`, README. Cliopatria needs credit, a link to the
   licence and a note that shapes were changed.
5. Look at 750, 1250, 1492, 1650 and 1860 before and after, and show Ben before it goes live.

## Open
- A few names are odd for their date ("Golden Horde" in 1650, "Denmark-Norway" after 1814): an override file, or report them upstream.
- Dates before Cliopatria's first states (3400 BC) stay as they are.

## Done when
Every date before 1886 shows that year's states with peoples in the gaps, tours and old share links still work, the
offline download grows by no more than about 5 MB (a suggestion), and `npm test` and the page checks pass.
