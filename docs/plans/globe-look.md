# Look: sea and sky, early-human routes, flags on cards

Ben, 2026-12-24: "the background and ocean could be prettier, and the square image for each country often cuts off flags if the image is
a flag"; "why does the dotted line in prehistory look so bad".

## Facts
- Look rules and values: `docs/ui.md` ("night atlas"), `:root` in `src/style.css`. The sea is one flat colour (`#122a45`) with a thin
  grid and a pale edge along coasts; behind the globe is near-black with a few stars. Relief covers land only
  (`pipeline/relief.py`, Natural Earth, public domain, which also has sea-floor depth).
- Routes (`human-routes` in `src/globe.ts`): each is 3 to 10 hand-placed points in `public/data/human.json` joined by straight lines,
  one weight and dash everywhere. So they have sharp corners, cut across sea and mountains, and look exact when they are rough.
  They also stay on the map until AD 1500, over Rome and the Mongols. `smooth()` in `globe.ts` rounds the tours' front lines.
- Card image: 64 x 64 px, `object-fit: cover`, which crops anything not square. By file name about 660 of the 2,500 images are flags.
- Frames on mid-range phones matter: no blur, and the map works before any decoration loads.

## Ideas
- Sea: depth shading or a slow gradient from coast to deep, a softer grid, a better glow at the globe's edge; a sky that is more than dots.
- Routes: curves along the coasts and valleys they followed, fading at the ends, with a direction; drawn up to the chosen date and
  gone some time after each ends.
- Flags whole in their own shape (`contain`, no box), coats of arms on a plain ground, photos cropped as now.

## Steps
Two or three looks as pictures of the real app for Ben to pick from (globe, phone, 60,000 BC, one card with a flag), then build the
one he picks. Check speed before and after.
