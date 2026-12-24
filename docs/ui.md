# Screen layout and look

Read before changing the layout, the map's look or adding a control. Current choices, open to better ones.

## Layout
- Aim: every control reachable without sideways scrolling, the map stays the star. Exploring time, looking things up
  and guided learning get equal space.
- Top bar: title, Tours, Search and a ⋯ menu. The date bar holds play (long-press changes speed), the step arrows, the
  date, Next change, the era tabs (one row, full names in `aria-label`s) and the slider.
- Everything else that is not the map goes in the one sheet (`src/sheet.ts`: card, search, tour). Phones (up to
  640 px wide) get peek, half and full heights; wider screens get a right-hand card. The map is always padded, so its
  centre is the middle of what is left visible (`sheetPadding`).
- **During a tour** the heading, progress line and Back / Next stay put and only the text scrolls. On phones the date
  bar and the Events button go, the sheet takes half the screen at every stop, and with the text swiped away a strip
  with ◀ title ▶ remains. On wide screens the date bar shrinks to the date and the slider. Arrow keys step.
- No "Layers" menu: each overlay gets its own map button (so far, Events). Bring a menu back only if there are more
  than about three. Early-human sites have no toggle and show for dates before AD 1500.
- Labels: sentence case, no terminal punctuation.

## Look ("night atlas", 2026-12-23, from a critique by Gemini Neon and one by Claude)
- Dark sea, twelve muted inks for countries (`src/palette.ts`), ivory text, brass (`--accent`) only for what is chosen,
  active or the main action. Newsreader for headings and the date, DM Sans for the rest. Values: `:root` in `style.css`.
- Map, bottom to top: sea, graticule, coast glow, land, countries, hill shading, lakes and rivers, borders, names,
  events, then what a tour adds. Relief and rivers load after the first map, and the map works without them.
- Events: a handful of the best-known ones from far away (at most 12 for the whole globe up to zoom 2), more with
  each half zoom level, all of them from zoom 7, never two dots closer than 34 px before that (`src/events.ts`). Best
  known = most Wikipedia language editions; a city counts for a fifth, as its article is not about its founding. Names
  show where there is room, the best known first.
- No blur behind panels (`backdrop-filter`): it costs frames over the map on mid-range phones.
- Alliances cover the normal colours completely (blue, red, grey for neutral), or the colours underneath show through.
- In `globe.ts`, never switch a paint property between a number and an expression that reads feature-state: MapLibre
  throws while tiles are loading.

## Checks
`npm run check:pages` (all `tests/*-check.mjs`; they also run before each deploy).

## Open
- If long-press for speed is too hidden, the fallback is a small "1x" label under the play button.
- Sheet heights, and how smooth the relief and rivers are, are to be judged on a real phone.
