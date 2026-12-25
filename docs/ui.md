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
- Without a link to a date the app opens on this day of the year in the past (`src/opening.ts`), turned to the place, with
  a strip above the date bar saying what happened. Tapping it opens the card; another date or ✕ puts the usual hint back.
  Links and tours open as they were.
- Holding the date with a finger opens a month and day picker (`src/day-picker.ts`): days from 1886, months from 1500. A
  month applies at once, with the map visible above it; a day also closes it.
- No "Layers" menu: each overlay gets its own map button (so far, Events). Bring a menu back only if there are more
  than about three. Early-human sites have no toggle and show for dates before AD 1500.
- Labels: sentence case, no terminal punctuation.

## Look ("night atlas", 2026-12-23, from a critique by Gemini Neon and one by Claude)
- Dark sea, twelve muted inks for countries (`src/palette.ts`), ivory text, brass (`--accent`) only for what is chosen,
  active or the main action. Newsreader for headings and the date, DM Sans for the rest. Values: `:root` in `style.css`.
- Before 1886 peoples and cultures are drawn at 40% under the states, with thin lines and paler names that give way to
  states' names, since their areas are rough. The words under the slider say both ("Borders in 1250 · peoples c. 1200").
- Next change outlines the 12 largest changes before 1886, as many states are redrawn in the same year there.
- Map, bottom to top: sea (five real-depth bands from Natural Earth 10m bathymetry, darker as it gets deeper),
  faint graticule, soft coast glow, land, peoples (before 1886), countries, hill shading, lakes and rivers, borders,
  names, events, then what a tour adds. Sea depths, relief and rivers load after the first map, and the map works
  without them. Behind the globe: a lit atmospheric rim, CSS starfield and faint starlight band (zero per-frame cost).
- Early-human routes: smoothed Catmull-Rom curves with a fading mint glow and arrowheads, drawn from their start date
  and gone after their era (deep-time routes clear by 3000 BC; later ocean voyages stay 300 years).
- Card thumbnails: flags show whole in their own shape (no box, up to 96 px wide), coats of arms and emblems show whole
  on a plain parchment ground, and photos stay cropped 64 × 64 px squares.
- Events: a handful of the best-known ones from far away (at most 12 for the whole globe up to zoom 2), more with
  each half zoom level, all of them from zoom 7. Before that, dots sit at least 34 px apart (`src/events.ts`). Best
  known = most Wikipedia language editions; a city counts for a fifth, as its article is not about its founding. Names
  show where there is room, the best known first.
- Capitals: small ivory dots from zoom 3. They have no button, as quiet dots at that zoom do not crowd the map; a tour that marks its own places hides them. Country names
  win over theirs, and a tap needs to be closer than for an event, so small countries stay tappable.
- No blur behind panels (`backdrop-filter`): it costs frames over the map on mid-range phones.
- Alliances cover the normal colours completely (blue, red, grey for neutral), or the colours underneath show through.
- In `globe.ts`, never switch a paint property between a number and an expression that reads feature-state: MapLibre
  throws while tiles are loading.

## Checks
`npm run check:pages` (all `tests/*-check.mjs`; they also run before each deploy).

## Open
- Nothing on screen says the date can be held. If that is too hidden: a small calendar button beside the date.
- If long-press for speed is too hidden, the fallback is a small "1x" label under the play button.
- Sheet heights, and how smooth the relief and rivers are, are to be judged on a real phone.
