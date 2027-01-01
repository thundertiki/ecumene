# Data pipeline

How `public/data/` is built. Read before running or changing a script in `pipeline/`.

Scripts in `pipeline/`, run in this order:
1. `fetch.sh` downloads into `raw/` (git-ignored).
2. `build.mjs` simplifies to `public/data/borders/` (each file: `borders` + one-per-polity `labels`) and adds 1886+
   period names. The snapshots before 1886 go to a folder `a` in `raw/`. Then `state-titles.mjs` looks up the articles Cliopatria
   links to, and `states.mjs` makes everything before 1886 (below). `states.mjs` needs `entities.json` from an earlier run.
3. `name-fixes.mjs` gives dated names where CShapes and the snapshots are wrong or late (USSR from 30 Dec 1922, not 1918) and
   takes the brackets off the rest, then `search.mjs` builds `search.json` for the search box (after both).
4. `entities.mjs` + `entities-search.mjs` map names to Wikipedia.
5. `eras.mjs` maps old-map names like "Egypt" to period articles by date (`pipeline/eras.json`); run before
   `summaries.mjs`.
6. `summaries.mjs` prebuilds `wiki/` (slow, rate-limited).
7. `apply-overrides.mjs` applies `entity-overrides.json` and resolves new names.
8. `fonts.mjs` fetches label glyphs into `public/fonts/`; `events.mjs` pulls Wikidata events into `events/`,
   then `event-weights.mjs` adds how many Wikipedia language editions cover each (about 15 minutes, rate-limited).
9. `rulers.mjs` pulls rulers and capitals from Wikidata into `rulers.json` (after `entities.mjs` and `states.mjs`). It asks
   only about polities not asked before (`rulers-asked.json`); `--all` refreshes every one.
10. `capitals.mjs` checks the hand-picked `capitals.txt` (city, years, name then, polity) against Wikidata and Wikipedia
    and writes `capitals.json`. A span whose years or name neither gives is left out and printed. The check is loose for
    years only Wikipedia has: the year must stand near the city's name. About three minutes the first time. New letters in
    a name: run `fonts.mjs` after it.
11. `today.mjs` picks the opening date for each day of the year from `events/` and the CShapes borders into
    `today.json` (after `event-weights.mjs` and `name-fixes.mjs`).
12. `quiz.mjs` picks the quiz's questions into `quiz.json`, from the borders, the articles and Natural Earth's cities (below). Run it again after
    any change to borders, names or summaries: `tests/quiz.test.mjs` fails when a question no longer fits the map.
13. `physical.mjs` makes `physical.json` (rivers and lakes), `bathymetry.mjs` makes `public/bathymetry/` (Natural Earth
    10m sea-floor depth tiles, z 0-2), and `relief.py` makes `public/relief/` (hill shading tiles; Python with numpy, and
    ImageMagick). Independent of the others; run only when their look changes.
14. `roads.mjs` makes `roads.json` (Roman roads) from Itiner-e, which it downloads (78 MB). Independent of the others.
15. `icon.mjs` draws the app icon and Android's start screen, every size, from the map data and `src/palette.ts`; run
    only when the icon changes.

## Before 1886: `states.mjs`
- States are Cliopatria's, by year, in files by era (`borders/s/`). Each shape has the years it shows in, so the app only
  filters. Its shapes are coarse already and are not simplified. Names in brackets are an empire's total drawn again over
  its parts: left out, but the parts share its colour and say "Part of".
- A name's article comes from `entity-overrides.json` where the automatic match finds none: add it there, run
  `apply-overrides.mjs`, then `summaries.mjs`. A name with no article gets a card that says where the map has it from.
- Peoples, from the snapshots, all drawn under the states (`peoples.mjs` reads and fixes the shapes):
  - The latest snapshot's shapes show whole as long as some of their land is free of states. A state that only the snapshot
    has goes once Cliopatria's states cover 30% of it.
  - Land that is still empty gets the peoples of older snapshots, newest first, up to `BORROW` (400) years, cut to what newer
    ones leave (`old` in the files: fainter on the map). Only names in `peoples.txt` are borrowed, so no dead state or colony
    comes back. A new name on a snapshot has to be added there by hand.
    Peoples who stayed longer than the maps say reach further by name (`reach`: Tuareg, Arabs, Malays, farmers of the Amazon...).
  - A people who were there before the first map that has them come `early`: the Bantu peoples of the map of 800 show from
    AD 500 (they reached South Africa by then) and cut the Khoisan of the maps before it. "Bantu" before that is
    "Hunters-gatherers": the maps have them all over central Africa from 8000 BC, thousands of years too soon.
  - A name stands deepest in the free part: `at` is then a list of [from year, x, y, km²], one entry per place over time.
  - If Cliopatria has the same polity (by name, article or `same`), the snapshot's shape stops when Cliopatria's first begins.
- `state-overrides.json` settles the rest, for the map of 123,000 BC too: `drop`, `rename` and `places`: `drop`, `keep`, `rename`, `noSubject`,
  `reach`, and `places` (wrong in one place only: no Khoisan on Madagascar, nobody on New Zealand before c. 1280).
- Cliopatria colours land an army only passed through like land its state governed. `raided` in the overrides gives such land back to who holds it
  on the map of another year (`giveBack` in `peoples.mjs`): by hand, case by case, each with a Wikipedia article. Land a deputy or vassal held for the
  empire stays its own (the Punjab under Khizr Khan). Sivas stays Timur's in 1402-1406: no source found says who held it.
- `entities.json` feeds `sameAs`: since 550 peoples were matched to articles (`f6692b6`), a rebuild also changes eight old names (Zapotec Empire, Pandya state...).
  `states.mjs` takes "same article" for "same state", and the articles given to peoples match some states: Zapotec Empire, Pandya state,
  Kingdom of David and Solomon, Maan and Hindu kingdoms and republics vanish; Caucasian Alans, Mixtecs and Dravidians change years.
  The fix: match by article only where the name was matched as a state, or settle the eight in `state-overrides.json`. Until then,
  build with that file from `f6692b6^` and put it back after.
- What is empty after that gets the peoples of `cultures.json`: name, years (for peoples who still exist, an estimated start where
  Wikipedia's introduction gives none), a box and a Wikipedia article. `drawnPeoples` in
  `peoples.mjs` turns the box into a rounded outline, rough on purpose, cut to the land. Earlier entries go over later ones, so narrow and
  dated peoples come first and broad language groups last. `over` puts one above the old maps, where those are wrong (Khoisan in the
  Congo in AD 100, West African farmers in Somalia). In the files they have `drawn`, and their card says they are drawn from archaeology.
  `empty` lists islands and ice: nobody drawn from before a place was settled reaches it.
- Land left empty (without Antarctica): about 11% in 10,000 BC and 9% in 8000 BC (much of it ice over Canada and Scandinavia), 3 to 5% from
  6000 BC on, of which Greenland is 1 to 1.6.
- Every year from 10,000 BC has its own map (`FIRST`); before that the map of 123,000 BC stands alone. States begin in 3400 BC (`first` in
  the manifest).
- Years are astronomical in the files (1 BC = 0); Cliopatria counts 1 BC as -1.
- One ink per name for all of history, chosen here, so nobody changes colour between two files.
- `old-names.json`: what a link shared before Cliopatria joined (it names a snapshot's place) opens now, by year.
- `presence.json` (the card's timeline) and `states.json` (articles) come from here too.
- After running it: `search.mjs`, `apply-overrides.mjs`, `summaries.mjs`, `rulers.mjs`, then `npm test`.

## Quiz: `quiz.mjs`
- `DROP`, `NO_CITY` and `CITY` in the script hold disputed places, wrong articles and errors in the border data. After a change
  of the borders, read the output of `-v` for more.
- At most 60 questions for each of five eras.
- The first run counts language editions for about 1,300 articles: 15 minutes, as Wikipedia limits the pace; `--no-count` goes without the missing ones.

## Spreads: `pipeline/spreads/`
A subject is one file, `public/data/spreads/<id>.json`, listed in `index.json`. The app needs no new code for the next one. Its fields are the types in
`src/spreads.ts`; in short:
- `places`: `[name, lon, lat, year, plus or minus, kind, source, extra]`, in order of year. `kinds` says what was found. `extra`: `note`, `cite` and `url`
  for a place with a paper of its own (its source is empty), `known` for a name that shows from zoom 3.4 (the others from 5.5).
- `sources`: credit, title, link, licence, what was changed. `tests/spreads-data.test.mjs` fails when a place, start, cropland or rating names none, when
  `LICENSES.md` or About lacks the link, licence, credit or changes of one, or when a text credits ourselves ("for this app", "picked by hand").
- `starts`: the ringed starting points. `opens`: the date the list opens it on. `every`: the arrows' and Play's step. `fresh`: years a dot stays white.
- `front` (left out: dots only): a half-degree grid with the year each spot was reached, in base64, not shapes: every year has its own front, in 0.1 MB. `cropland`: the same grid also holds land under crops.
- `rated` (optional): regions as runs of cells, and a level for each rated year.
- Years only so far. A subject by day (the Black Death) needs its days as numbers in `year`, and the labels for them.

Farming: `npm run data:spreads` (downloads, then `farming.py`; on `hub` with `~/venvs/ecumene/bin/python -I pipeline/spreads/farming.py`, `-v` prints the strays). Needs xlrd,
python-docx, h5py, numpy, scipy, shapely, pyshp, pyproj and `pdftotext`. `lists.py` reads the seven lists and calibrates; `farming.places.json` is the part
kept by hand: places, starting points, `drop`, `keep`, `rename`, `known` and `notBefore` (a region and the year before which its dates are mistakes, with why).
- An early date counts only when two others within 450 km are at most 400 years later. `keep` has the true firsts that stand alone.
- From AD 1 on, land also counts from the year crops cover 1% of it (HYDE 3.3, about 450 MB to download): the lists hold early farming, so without it Russia and Brazil stayed
  grey to this day. HYDE is a reconstruction, by population before 1960; it has dates each century to 1700, then each ten years.
- p3k14c puts places in the middle of a county or district: where another list has the same place, that position is used, else one dot a spot, the earliest.
- "before its region" in the output: a dot long before the experts of ArchaeoGLOBE see any farming there. The four it prints now are known and sourced.

`public/data/human.json` (early human sites and routes) is hand-written: keep dates hedged.
`public/data/` is generated, but committed so the site builds without running the pipeline.
npm shortcuts: `npm run data:fetch`, `data:build`, `data:entities`, `data:summaries`, `data:fonts`,
`data:states`, `data:search`, `data:rulers`, `data:capitals`, `data:today`.
