# Faster loading, and an offline copy that survives updates

## Facts
- `src/sw.js` keeps files under a cache named by a hash of everything in `public/`, so any release throws all of it away and the app
  downloads what it needs again.
- `events.json` is 1.1 MB (loaded whole after the first map), `wiki.json` 2.4 MB (loaded with the first card), the 12 files of
  `borders/s/` 0.2 to 1.4 MB each. Everything under `public/data` is 16 MB, 4 MB compressed.
- Only dates visited work offline; nothing says so on screen.

## Steps
1. Data files get their own cache, checked by each file's own hash, so an update fetches only what changed. The app shell keeps
   today's way. A half-updated copy must never mix old and new files that depend on each other (`index.json` and `borders/s/`).
2. Split `events.json` and `wiki.json` by era; load the one on show, then its neighbours.
3. Perhaps "Keep everything offline" in the menu, with its size.

## Done when
A release that changes one data file downloads that file only (a page check with two builds), the first map of a date needs less than
today, and an installed copy still works without a connection.
