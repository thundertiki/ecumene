# 300,000 years of humans on the map

## Goal
From the first Homo sapiens (about 300,000 years ago) to 10,000 BC, the map shows who lived where and how people spread, with the
ice sheets and the lower sea that explain it.

## Facts
- From 10,000 BC on every year has its own map (`FIRST` in `pipeline/states.mjs`), with hand-drawn cultures in `pipeline/cultures.json`.
  Before that there is one map: `bc123000`, with ranges of Homo sapiens' relatives and ancestors. On top of it are the dated sites and routes of `public/data/human.json`, from 300,000 years ago.
- What can honestly be drawn: named cultures in the best-dug places from about 45,000 years ago (Aurignacian 43,000 to 26,000 years ago,
  Gravettian from about 33,000: Wikipedia), "people were here by now" elsewhere, and before that only ranges of species.
- Ice and sea: PaleoMIST 1.0 (CC BY 4.0, confirmed, https://doi.org/10.1594/PANGAEA.905800) has ice sheets and land height every 2,500
  years for the last 80,000, about 3.5 GB as a zip, 0.25 degree grids. Not checked: whether the ice margins come as shapes.
  Older ice: Batchelor and others' outlines (https://osf.io/7jen3/), whose article is CC BY 4.0 but whose files have no licence set: ask
  the authors, or draw none. Coasts can follow Spratt and Lisiecki's sea level (CC0, 800,000 years, https://doi.org/10.25921/rd66-5820).
- Sites: ROAD, the ROCEEH Out of Africa Database (Africa and Eurasia, 3 million to 20,000 years ago), CC BY-SA 4.0 by its 2023 paper
  (share-alike: its own file). p3k14c (radiocarbon dates, CC0) covers the later part; only its fuzzed version is public.
- Species ranges over time: no open data of finds as ranges found; Timmermann 2022's modelled habitats have contradictory terms.
- A design run proposed other shapes for this (not yet answered): https://hub.polydactyl-capella.ts.net:8459/ecumene-deep-time/
- Data licences go in `public/data/LICENSES.md`. No calls to other sites while the app runs.

## Steps
1. Settle sources and licences, and look at how others draw this (atlases, other globes). Write down what each date range can show.
2. Ice sheets and the old coastline by date, as quiet layers: Beringia, Sahul, Doggerland. Check drawing speed and download size.
3. Species ranges that grow and shrink with dates (Homo sapiens, Neanderthals, Denisovans, Homo erectus, others), each with a source.
4. The spread of Homo sapiens as a moving front, tied to the dated sites; debated dates say so, as `human.json` does. The look and the drawing of a front as farming has them: `docs/ui.md` (Spreads), `src/spread-layer.ts`.
5. Cultures from about 45,000 years ago where digs define them, in the same form as the hand-drawn areas of later dates.
6. The date bar over 300,000 years: today it is made for the last 5,000 or so.

## Open questions
- The colours and the look of ice, old coasts and the front: show Ben pictures of two or three dates before building it all.
- Is a sentence of story per stretch (a tour, say) part of this or a later card?

## Done when
Dragging from 300,000 years ago to 10,000 BC shows ranges, ice and coast changing, no area stands where the sources have nobody, every
area names its source, tests pass, and Ben has seen it before it goes live.
