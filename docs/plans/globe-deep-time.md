# The Ice Age on the map: ice, coasts, kinds of human, finds

## Goal
Dragging from about 300,000 years ago to 10,000 BC shows the ice and the coasts changing, coloured areas for the kinds of human alive
then, Homo sapiens spreading as a moving front, the named Ice Age cultures, and many more dated finds to tap. Ben, 2026-12-29: "Just the ice and the coasts: Want it", "And the colored areas with different
human ancestors, and more "events" of sites we found artifacts like Venus of Willendorf and flint arrowheads and early flutes", then "Wait I like the moving settlement front and ice age cultures".
The ideas this came from: https://hub.polydactyl-capella.ts.net:8459/ecumene-deep-time/

## Facts
- From 10,000 BC on every year has its own map (`FIRST` in `pipeline/states.mjs`). Before that there is one, `bc123000`.
  `public/data/human.json` has about two dozen dated sites and the routes. `MIN_YEAR` in `src/timeline.ts` is already 300,000 BC.
- Event dots are built from Wikidata by `pipeline/events.mjs` (battles, sieges, treaties, cities), nothing older than history.
- Ice and land height: PaleoMIST 1.0 (CC BY 4.0, confirmed, https://doi.org/10.1594/PANGAEA.905800), every 2,500 years for the last
  80,000, about 3.5 GB as a zip, 0.25 degree grids. Not checked: whether the ice margins come as shapes.
- Coasts before that: sea level by Spratt and Lisiecki (CC0, 800,000 years, https://doi.org/10.25921/rd66-5820) on today's sea floor.
- Ice before 80,000: Batchelor and others (https://osf.io/7jen3/); the article is CC BY 4.0, the files have no licence set. Without the
  authors' yes, draw no ice that early and say so on screen.
- Areas of each kind of human: no open data of ranges over time was found. Timmermann 2022's modelled habitats have contradictory terms.
- Finds: ROAD (CC BY-SA 4.0 by its 2023 paper, share-alike: its own file; Africa and Eurasia, to 20,000 years ago), p3k14c (CC0, later
  dates), Wikidata (CC0) with Wikipedia articles.

## Steps
1. Ice and coasts by date as quiet layers, moving while the date is dragged: sand for land that is now sea (Beringia, Sahul,
   Doggerland). Check drawing speed and download size. A try-out of the look: three pictures on the page above.
2. Coloured areas for Homo sapiens, Neanderthals, Denisovans, Homo erectus and the smaller kinds (Flores, Luzon, Homo naledi), changing
   at a handful of dates. Drawn by hand from where their remains are, in the form of `pipeline/cultures.json`: each area with a Wikipedia
   article, soft edges, and words saying it is a rough area from finds, not a border.
3. Finds as event dots with their own cards: art (Venus of Willendorf, the Lion-man, Chauvet), music (the Hohle Fels and Divje Babe
   flutes, the latter debated), tools and weapons (the oldest arrowheads, spears, needles), fire, burials, fossils. Well over a hundred,
   each dated, placed where it was dug up, with its article; debated dates say so.
4. The spread of Homo sapiens as a moving front, tied to the dated finds; debated dates say so, as `human.json` does. The look and the
   drawing of a front as farming has them: `docs/ui.md` (Spreads), `src/spread-layer.ts`.
5. Named cultures from about 45,000 years ago where digs define them (Aurignacian 43,000 to 26,000 years ago, Gravettian from about
   33,000 and the rest), in the same form as the hand-drawn areas of later dates, each with its Wikipedia article.

## What can go wrong
- The areas and the front look more certain than they are: hence the soft edges, the words and the "debated" dates.
- Front, areas and cultures on top of each other: the front is a line with its glow, the kinds of human a faint wash, cultures outlines
  with names. Try it on two or three dates first.
- Finds bunch in Europe because more digging was done there: look for the other continents on purpose.

## Not in this
"Lamps in the dark" and the other ideas on the page: not asked for.

## Done when
Dragging from 300,000 years ago to 10,000 BC shows ice, coasts, areas, the front and cultures changing and finds appearing, every area and find names its
source, tests pass, and Ben has seen it before it goes live.
