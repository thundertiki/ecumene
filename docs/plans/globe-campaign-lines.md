# Campaign lines in tours

## Goal
A tour stop can show how far an army went without colouring the land as its state's: a line with arrowheads and a label such as "Timur's raid on
Delhi, 1398".

## Facts
- The map has one colour per state, so a raid and a conquest look the same. Where the border data draws a raid as rule, `raided` in
  `pipeline/state-overrides.json` corrects the borders; this is the other half, showing the raid as a raid.
- Tours have two kinds of line (`src/tours.ts`): `arrows` (treaties: brass, dashed, between two points, tap for a card) and `fronts` (hand-drawn, cream,
  solid, label only in the legend of the tour sheet). Drawing: `setArrows` and `setMarks` in `src/globe.ts`; legend: `src/tour-panel.ts`.
- MapLibre draws arrowheads as a symbol layer along the line (`symbol-placement: line`). The app's glyphs are prebuilt (`pipeline/fonts.mjs`), so an
  arrow character has to be in them, or be a small image added to the map.

## Suggested steps
1. `campaigns` in the tour file: `{ id, label, line: [[lng, lat], ...], wiki }`, `campaigns: [ids]` on a stop; `validateTour`, and a stop in `tests/fixtures/sample-tour.json`.
2. Draw them so they can't be taken for a treaty line or a front, dark first (`docs/ui.md`), with an entry in the sheet's legend that says "approximate".
3. Mongol tour, the lines whose stages Wikipedia names: Khwarazm 1219-1221, Hülegü to Baghdad and on to Ain Jalut 1256-1260, Timur to Delhi 1398-1399 and to
   Ankara 1402. Coordinates from each place's article; a line runs only through places an article names.
4. Timur's text can then say what the line shows. Ben reads changed text before it goes live (`docs/tours.md`).

## Open
- Whether World War I wants some too (the Schlieffen march, Gorlice-Tarnow): suggest it, in a later card.

## Done when
The Mongol tour shows its campaigns as labelled lines on phone and desktop, they vanish when the tour closes, the tour checks pass, and Ben has read the changed text.
