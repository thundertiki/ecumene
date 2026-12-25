# Better names and cards

## Facts
- 630 of the 2,111 peoples on the map before 1886 have no Wikipedia article (`pipeline/unmatched.txt`), so their card says "No matching
  Wikipedia article yet". A wider search was too rate-limited once (`docs/dead-ends.md`).
- 38 names after 1886 carry the snapshots' brackets: "Senegal (FR)", "Gold Coast (GB)", "Congo (France)", "German E. Africa
  (Tanganyika)". `pipeline/name-fixes.mjs` gives eight great powers dated names; the same way fits these.
- The card already says "Colony of France" from CShapes, so the bracket adds nothing.

## Steps
1. Proper names with dates for the 38 ("French Senegal", "Gold Coast", "Middle Congo"...), checked against Wikipedia; one not found
   there is listed, not guessed.
2. The unmatched: fix spellings and variants first ("Boethuk", "Navaho"), then a plain card for the rest: what the map knows (area
   from which map, when it shows), without a dead end.
3. Labels, search and old links keep working: links after 1886 use codes, before it names (`old-names.json`).

## Done when
No bracket names after 1886 except real ones, far fewer than 630 unmatched, and no card that only apologises.
