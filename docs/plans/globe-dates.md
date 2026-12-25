# Date navigation: fast enough for every control it offers

Ben, 2026-12-24: "the map won't even change when I move quickly between dates [...] if it doesn't support the scroll bar speed it
shouldnt be an option. Date navigation needs a lot of work". And: "should every date change be 'baked in' or something so it
doesn't have to calculate every time".

## Goal
Whatever the date control allows, the map shows. No speed, step or drag that the map cannot follow on a mid-range phone.

## Facts
- Which shape shows in which year is worked out in the pipeline already. What takes time is MapLibre: a new date is a new filter,
  and its worker then builds every visible layer's triangles and lines again for each tile, from all shapes of the file (up to
  2,700 before 1886, of which 100 to 300 show; about 800 for 1886-2019).
- Fixed on 2026-12-24: the outline for "what changed" was rebuilt without a date filter, layers for tours were built while unused,
  and each new date cancelled the drawing of the one before. Redraws in a 3 s drag on `hub`, without a graphics card: 1500-1880
  went 0 -> 30, 1900-2000 went 10 -> 50 (yesterday's snapshots: 40 to 70 and 10).
- The slider is far finer than a finger: on a 390 px phone one pixel is about 10 months in 1500-1799 and 3 months after 1945.
- Play has speeds 1x, 3x, 10x: 1x crosses the whole track in 4 minutes, 10x in 24 seconds.
- Steps: a year before 1500, a month to 1885, a day from 1886. Next change: 468 years before 1886, any day after.
- `tests/states-check.mjs` has a drag check to build on.

## Ways to make a change of date cheap (try, measure, pick)
1. **Smaller hand-over:** give the map only the shapes of the chosen date (`setData` with 100 to 300) instead of filtering 2,700.
2. **Everything loaded once:** no filter; feature-state switches shapes on and off, so nothing is rebuilt. Risk: every hidden shape
   is still drawn see-through, which may be slow on a phone.
3. **Own drawing layer:** the file's shapes go to the graphics card once, with their years; the date is one number. Fastest, but
   lines, the globe's curve and taps become our code.
4. Files per year, or pictures per year: 468 files repeat the same shapes many times over (offline size), and pictures blur when
   zoomed and cannot be tapped. Probably not.

Also worth trying: load the neighbouring files before they are needed, and draw fewer details while the finger moves.

## The controls (show Ben mock-ups before building)
- While dragging, move in steps the map can follow (for example decades or years), and the exact month or day once it stops.
- A large date by the finger while dragging, since the finger covers the slider.
- Marks on the track where something changes, so dragging lands on interesting dates.
- Play by changes rather than by time, and only at speeds that keep up.
- Era tabs, step arrows, Next change, holding the date: do they still earn their place together?
- From 1886, stepping from 31 December to 1 January outlines nothing: `view.ts` subtracts `ordinal()` values, which jump by about
  8,900 there, over the limit of 400. `dayIndex()` gives real days.

## Done when
A quick drag through each era changes the map all the way along, Play keeps up at every speed offered, both measured on Ben's phone
or with its processor slowed to match, and a page check guards it.
