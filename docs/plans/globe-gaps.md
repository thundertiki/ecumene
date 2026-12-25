# Before 1886: fewer grey gaps, and the right peoples

## Goal
Land without a state shows who lived there where the sources say so, and nothing where nobody lived.

## Facts
- Land left blank (Antarctica left out):

| Year | Now | Peoples trimmed, not dropped | Also peoples of the 400 years before |
|---|---|---|---|
| 100 | 34% | 32% | 7% |
| 750 | 17% | 13% | 13% |
| 1250 | 17% | 14% | 9% |
| 1492 | 19% | 16% | 5% |
| 1650 | 35% | 29% | 6% |
| 1783 | 26% | 22% | 6% |
| 1860 | 23% | 18% | 6% |
| 1880 | 23% | 15% | 5% |

- A people's shape goes entirely once states cover 30% of it (`COVERED` in `pipeline/states.mjs`). Trimming it means cutting it by
  the states of each stretch of years, so more shapes and a bigger file; drawing it whole under the states gives the same picture
  for free, because `states-ground` already hides what is below a state. What then needs a rule is its name's place.
- The last column is an upper limit: peoples move, so an older map's shape needs a label such as "from a map of c. 1700" (the card
  has that line) and a limit on how old it may be.
- **Wrong in the snapshots:** Madagascar is "Hunters-gatherers" from 10,000 to 3000 BC and "Khoisan" from 1500 BC to AD 500, while
  the app's own marker says settled c. AD 500. Its "Merina Kingdom" in 1000 is some 500 years early. New Zealand is
  "Kelteminar" (a Central Asian culture) in 5000 BC. "M?ori" in 1878 is a broken name. Ben noticed Madagascar on 2026-12-24.
- `state-overrides.json` can drop or rename by name and years, not by place: Madagascar needs a place too, as "Khoisan" is right in
  southern Africa. The snapshots before 3400 BC are copied as they are and need the same fixes.
- Generic names ("Hunters-gatherers") say little: the name of the region's culture, or a plainer card, may be better.

## Steps
1. Keep covered peoples under the states; settle where their names go.
2. Borrow from older snapshots with a limit; list what it brings and settle odd ones.
3. Drop or fix peoples where nobody lived yet: check islands against `human.json` (Madagascar, New Zealand, Iceland, Hawaii...).
4. Show Ben 100, 1250, 1650, 1860 and 5000 BC before it goes live.

## Done when
Blank land is well below today's in the table's years, no people stands on land not yet settled, and tests and page checks pass.
