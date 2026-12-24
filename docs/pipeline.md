# Data pipeline

How `public/data/` is built. Read before running or changing a script in `pipeline/`.

Scripts in `pipeline/`, run in this order:
1. `fetch.sh` downloads into `raw/` (git-ignored).
2. `build.mjs` simplifies to `public/data/borders/` (each file: `borders` + one-per-polity `labels`) and adds 1886+
   period names.
3. `name-fixes.mjs` gives a few great powers their dated names (USSR from 30 Dec 1922, not 1918), then `search.mjs` builds `search.json` for the search box (after both).
4. `entities.mjs` + `entities-search.mjs` map names to Wikipedia.
5. `eras.mjs` maps old-map names like "Egypt" to period articles by date (`pipeline/eras.json`); run before
   `summaries.mjs`.
6. `summaries.mjs` prebuilds `wiki.json` (slow, rate-limited).
7. `apply-overrides.mjs` applies `entity-overrides.json` and resolves new names.
8. `fonts.mjs` fetches label glyphs into `public/fonts/`; `events.mjs` pulls Wikidata events into `events.json`,
   then `event-weights.mjs` adds how many Wikipedia language editions cover each (about 15 minutes, rate-limited).
9. `rulers.mjs` pulls rulers and capitals from Wikidata into `rulers.json` (after `entities.mjs`).
10. `capitals.mjs` checks the hand-picked `capitals.txt` (city, years, name then, polity) against Wikidata and Wikipedia
    and writes `capitals.json`. A span whose years or name neither gives is left out and printed. The check is loose for
    years only Wikipedia has: the year must stand near the city's name. About three minutes the first time. New letters in
    a name: run `fonts.mjs` after it.
11. `today.mjs` picks the opening date for each day of the year from `events.json` and the CShapes borders into
    `today.json` (after `event-weights.mjs` and `name-fixes.mjs`).
12. `physical.mjs` makes `physical.json` (rivers and lakes) and `relief.py` makes `public/relief/` (hill shading
    tiles; Python with numpy, and ImageMagick). Independent of the others; run only when their look changes.
13. `icon.mjs` draws the app icon and Android's start screen, every size, from the map data and `src/palette.ts`; run
    only when the icon changes.
14. `artifact.mjs` packages the artifact.

`public/data/human.json` (early human sites and routes) is hand-written: keep dates hedged.
`public/data/` is generated, but committed so the site builds without running the pipeline.
npm shortcuts: `npm run data:fetch`, `data:build`, `data:entities`, `data:summaries`, `data:fonts`,
`data:search`, `data:rulers`, `data:capitals`, `data:today`.
