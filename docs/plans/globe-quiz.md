# Quiz: "Who ruled here in 1200?"

## Goal
A quick game on the map that makes someone look at places and times they would not pick themselves.

## Facts
- The state at a place and year is in the border files (`borders/s/` before 1886, CShapes after), all offline.
- Not every question is fair: small states, places on a border, and peoples (rough areas). Area, Wikipedia language editions
  (`event-weights.mjs` counts them for events) and distance from the border can pick good ones.
- Everything that is not the map goes in the one sheet, and a tour is the model for a mode that takes over the date bar
  (`docs/ui.md`). It must leave the map as it found it.

## Ideas (show Ben a mock-up first)
- A pin and a year, names hidden, four answers; then the map with names, a line of text and "Look around here".
- The other way round: "Tap the Mali Empire" in 1350, scored by distance.
- "Which year is this?" from the map alone.
- Five questions a round; a daily round that is the same for everyone needs no server (the date picks the questions).
- Best score kept on the device only.

## Done when
A round can be played on a phone with one hand, wrong answers teach something, and a page check plays a round.
