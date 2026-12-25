# Tour: European empires, 1886-1975

## Goal
How European states came to rule most of Africa and much of Asia, and how that ended, stop by stop on the map.

## Facts
- Format, tone, rules and the agreed samples: `docs/tours.md`. Ben reads the text before release.
- Borders are day-exact here (CShapes), with `owner` and `status` (colony, protectorate, mandate) on each shape. `blocs` shade members
  by date and colonies follow the power that ruled them (`blocLookup`), as in the World War I tour.
- The map starts in 1886, after the Berlin Conference (1884-85). Since 2026-12-24 the years before it are by year too
  (Cliopatria), so a first stop on the 1870s is possible.
- Names after 1886 still have the snapshots' brackets ("Senegal (FR)"); `docs/plans/globe-names.md` covers those.

## Steps
1. An outline of sections and stops, with the dates at which the map really changes, for Ben's yes.
2. Text, each fact and figure checked against the stop's Wikipedia article; places and pins as in the World War I tour.
3. `npm run check:tours` and the page checks, then Ben reads it.

## Open
- About how many stops (World War I has 57)? Rule by the United States and Japan: in, or named as a limit of the tour?
