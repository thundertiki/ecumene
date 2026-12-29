# Next (one block per task in flight)

Full ordered plan: `docs/roadmap.md`.

## The page check `update` fails on GitHub
- Twice on 2026-12-28 (`gh workflow run page-checks.yml`), the other checks passed, and on `hub` this one passes too: on GitHub, after an update the page fetches `relief/3/2-2.webp` beside the one changed file. To find out: a map tile that was
  never kept, so the check is too strict, or a real extra download.

## Not checked since the peoples were drawn by hand (10,000 BC to 1885)
- Start years of peoples who still exist (Naga, Baloch, Somalis and others in `pipeline/cultures.json`) are estimates where Wikipedia's
  introduction gives none.

## A rebuild of the borders before 1886 changes eight old names
- `states.mjs` takes "same article" for "same state", and the articles given to peoples in `f6692b6` match some states: Zapotec Empire, Pandya state, Kingdom
  of David and Solomon, Maan and Hindu kingdoms and republics vanish; Caucasian Alans, Mixtecs and Dravidians change years. To do: match by article only
  where the name was matched as a state, or settle the eight in `state-overrides.json`; then a rebuild changes nothing by itself.

## Unverified on a real phone
- The quiz: reach of the answers with one thumb, and how soon names and outline appear after an answer.
- How smooth the map is with relief and rivers; the tour sheet at half height and the strip left when it is swiped away.
- Holding the date for the month and day picker: on Android and iPhone the phone's own long press must stay away.
- 0.5.0: sheet drag and heights, keyboard with full-height search.
- The date bar: flicking the ruler, and how smoothly the map follows the strip (measured on a computer's graphics card: every
  date asked for is drawn, 50 to 60 a second, about 10 with the processor slowed six times).
- Spreads: how smoothly the front follows a drag (60 pictures a second on a computer's graphics card, about 22 with a phone-size
  screen and the processor slowed four times).
- Older: Share button (share sheet / copy).
