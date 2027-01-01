# Screen layout and look

Read before changing the layout, the map's look or adding a control. Current choices, open to better ones.

## Layout
- Aim: every control reachable without sideways scrolling, the map stays the star. Exploring time, looking things up
  and guided learning get equal space.
- Top bar: title, Tours, Search and a ⋯ menu.
- The date bar: Play, ‹ and › (the change of borders before and after, outlined), the date (tap to type, hold for the
  picker) and the speed; the words on precision; then two ways to move:
  - **The ruler** goes near: the years slide under a needle, with a brass mark at every change. Pull, flick or tap it.
    Any year can be chosen, any month from 1886; close to a mark it takes that day.
  - **The strip** goes far: all of history at once, higher where borders change more often. It stops at changes only, so
    every movement shows another map. It took the place of the slider and the era tabs (Ben 2026-12-26: "We can completely
    redesign the picker, and don't need the era buttons if they no longer make sense").
- Play goes from change to change, 1, 2, 4 or 8 a second, waits until each map is drawn, and leaves out
  the speeds this device has not kept up with. Before 3400 BC people reaching a new place are stops too.
- The border files load in the background after the first map (2.5 MB), so that a drag finds them ready.
- Everything else that is not the map goes in the one sheet (`src/sheet.ts`: card, search, tour). Phones (up to
  640 px wide) get peek, half and full heights; wider screens get a right-hand card. The map is always padded, so its
  centre is the middle of what is left visible (`sheetPadding`).
- **During a tour** the heading, progress line and Back / Next stay put and only the text scrolls. On phones the date
  bar and the Events button go, the sheet takes half the screen at every stop, and with the text swiped away a strip
  with ◀ title ▶ remains. On wide screens the date bar shrinks to the date and the strip. Arrow keys step.
- Without a link to a date the app opens on this day of the year in the past (`src/opening.ts`), turned to the place, with
  a strip above the date bar saying what happened. Tapping it opens the card; another date or ✕ puts the usual hint back.
  Links and tours open as they were.
- Holding the date with a finger opens a month and day picker (`src/day-picker.ts`): days from 1886, months from 1500. A
  month applies at once, with the map visible above it; a day also closes it.
- **Spreads** (button beside Events; on phones both sit under the legend): opens the list of subjects in the sheet. An open one takes the map over: legend card
  top left (✕ goes back), the line under the date counts its places, the ruler, strip, arrows and Play go by its dates. A tour, or going to a
  country, closes it. From the list farming opens on 5500 BC, where most is moving; a link (`#-5499&spread=farming`) keeps its own date.
- **Quiz** (button beside Spreads, `src/quiz-control.ts`): "Who ruled here in 1200?", a pin on a city of today, four answers. Five
  questions a round, one from each era, oldest first. The first round of a day is the same for everyone (the date picks
  it), then any number of others; the best score stays on the device.
  - "Share result" gives the score as squares, no names, and a link to the same five questions (`#quiz=<day or seed>`, which opens that round).
  - While it asks, nothing on the map tells: no names, events, capitals, date bar or top buttons, and taps do nothing. Answers and Next are at the bottom, under the thumb;
    on phones the sheet keeps one height, so that neither they nor the map move.
  - "Look around
    here" puts the answer's text away: the date bar is back, countries open their cards, and a strip leads back.
  - ✕ restores the date, the view and an open subject of Spreads. The address stays that of the view before, so a reload goes there. Without a network it says so when a map of the round is not
    on the device.
- **Who has held this spot?** (a long press, a right click, or the button on a tapped country's card; `src/spot-control.ts`): the
  list of states at that point, oldest first, and where the map has no state, its peoples, marked as rough. A tap goes to the start of a line; moving the date moves
  the mark in the list. Nothing is made ahead: a worker reads every border file (about 2 s). Link: `&spot=<lng>,<lat>`. Not during a tour or the quiz.
- **Save a video** (⋯ menu, `src/clip-control.ts`): two dates, upright or wide, 10, 20 or 40 s. The map takes the clip's shape above one panel, so what shows is
  what is saved. Time moves evenly along the strip's scale. The pictures are made one by one (`src/clip-recorder.ts`), not recorded from the screen: a slow
  device only takes longer. The date, the app's address and the sources are in the picture; with CShapes in it, its licence too (`clipCredit`). No events or capitals.
  On phones it saves through the share sheet.
- **Roads** (button, only from AD 100 to 400, off at first, kept per device): Roman roads as pale lines, main ones from far away, the others from zoom 4, stronger where
  certain. Hardly any has a date, so they show as one network while about all were in use, and the line under the date says that most courses are estimates.
- No "Layers" menu: each overlay gets its own map button (so far, Events, Spreads and, in Roman years, Roads; Quiz stands with them). Bring a menu back only if there are more
  than about three. Early-human sites have no toggle and show for dates before AD 1500.
- Labels: sentence case, no terminal punctuation.

## Look ("night atlas", 2026-12-23, from a critique by Gemini Neon and one by Claude)
- Dark sea, twelve muted inks for countries (`src/palette.ts`), ivory text, brass (`--accent`) only for what is chosen,
  active or the main action. Newsreader for headings and the date, DM Sans for the rest. Values: `:root` in `style.css`.
- Before 1886 peoples and cultures are drawn at 40% under the states, with thin lines and paler names that give way to
  states' names, since their areas are rough. Where the date's own map shows nobody, peoples of an older one, or drawn by hand, stand in at 27%.
  A name stands in the part no state covers. The words under the date say both ("Borders in 1250 · peoples c. 1200 or
  earlier"), and a people's card says which map it is from.
- ‹ and › outline the 12 largest changes before 1886, as many states are redrawn in the same year there.
- Map, bottom to top: sea (five real-depth bands from Natural Earth 10m bathymetry, darker as it gets deeper),
  faint graticule, soft coast glow, land, peoples (before 1886), countries, hill shading, lakes and rivers, borders,
  names, events, then what a tour adds. Sea depths, relief and rivers load after the first map, and the map works
  without them. Behind the globe: a lit atmospheric rim, CSS starfield and faint starlight band (zero per-frame cost).
- Early-human routes: smoothed Catmull-Rom curves with a fading mint glow and arrowheads, drawn from their start date
  and gone after their era (deep-time routes clear by 3000 BC; later ocean voyages stay 300 years).
- Spreads: land grey with its hills, no country or people colours, states as pale outlines (38%) with names at 80%, no capitals or early humans. Land near a
  dated place, or from AD 1 on under crops, in six greens, brightest for the newest 1,000 years (`SHADES` in `spread-layer.ts`), under a pale bright front that also runs along the coasts.
  Dots white and larger for 500 years, then small. Starting points ringed. No arrows: they would be drawn by hand. The front glides to a new date.
  A tap: dot first, then event, then the land: since when it had crops, and its region's rating. Cards name source and licence only; what was changed is in About.
- Card thumbnails: flags show whole in their own shape (no box, up to 96 px wide), coats of arms and emblems show whole
  on a plain parchment ground, and photos stay cropped 64 × 64 px squares.
- Events: a handful of the best-known ones from far away (at most 12 for the whole globe up to zoom 2), more with
  each half zoom level, all of them from zoom 7. Before that, dots sit at least 34 px apart (`src/events.ts`). Best
  known = most Wikipedia language editions; a city counts for a fifth, as its article is not about its founding. Names
  show where there is room, the best known first.
- Capitals: small ivory dots from zoom 3. A tour that marks its own places hides them. Country names
  win over theirs, and a tap needs to be closer than for an event, so small countries stay tappable.
- No blur behind panels (`backdrop-filter`): it costs frames over the map on mid-range phones.
- Alliances cover the normal colours completely (blue, red, grey for neutral), or the colours underneath show through.
- In `globe.ts`, never switch a paint property between a number and an expression that reads feature-state: MapLibre
  throws while tiles are loading.

## On a TV
`?tv` in the address takes the buttons off; the app around the page steers it with window events and hears its state in the console
(`src/remote.ts`). `clean` leaves the map and its date alone on the screen.

## Checks
`npm run check:pages` (all `tests/*-check.mjs`; run now and then, not before a deploy).

## Open
- Nothing on screen says the date can be held. If that is too hidden: a small calendar button beside the date.
- Sheet heights, and how smooth the relief and rivers are, are to be judged on a real phone.
