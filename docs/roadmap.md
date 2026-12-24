# Roadmap

The ordered plan, from the review of the whole app on 2026-12-23 (Claude, with a design critique by Gemini Neon). Work
top to bottom. Move the one being worked on into `docs/next.md`; done items leave this list (git keeps them).

What the app does better than others found: day-exact borders 1886-2019, offline, free, honest about precision. What
holds it back: before 1886 the map jumps between about 40 snapshots, the event dots have no order of importance, and a
newcomer meets a map with no story. The plan follows from that.

## 1. Make the map worth exploring
- [ ] **Rank the events.** 8,675 dots, 403 of them for 1914-18, all equal. Give each a weight (number of Wikipedia
      language editions, from Wikidata) and show the top ones first as you zoom in.
- [ ] **Cities as dated points:** about 200 historical capitals with the names used then, shown from mid zoom. The
      tours' `places` are a start.
- [ ] **Today in history:** open on a date with something to see (a border change or event on this day), instead of
      always 28 July 1914.
- [ ] **Fine date scrub on phones:** long-press the date for a month and day picker.

## 2. More stories
- [ ] Next tours: European empires 1886-1975 (uses the colony shading built for World War I), then WWII.
- [ ] Older tours in the new form: give Rome, the Mongols and the USSR `places` and pins.
- [ ] Quiz: "Who ruled here in 1200?" Tap the map, then see the answer.
- [ ] Wars as dated areas, not only dots: the tour's blocs and front lines are the format to grow from.

## 3. Better borders before 1886
- [ ] Prototype Cliopatria (CC BY, yearly shapes from about 1850) beside the snapshots: `docs/market-research.md` 6-8.
      It would also lift the non-commercial limit if CShapes went too. The biggest gain in the data, and the biggest job.
- [ ] Period names after 1886 beyond the great powers (`pipeline/name-fixes.mjs` has eight; labels such as
      "Mandatory Palestine (GB)" and "Syria (France)" are the snapshots' wording).
- [ ] Clean `pipeline/unmatched.txt`, then give peoples and cultures a plain card without a Wikipedia link.

## 4. The code
- [ ] **Split `src/main.ts`** (780 lines, nearly all one function): tour control, search, playback and the date bar each
      in a module with the state it owns. Most past bugs were two of these moving the map at once.
- [ ] Load `events.json` (1.1 MB) by era, and only when its dots are on.
- [ ] The offline cache is thrown away whole at each release, since its name hashes all data: keep data files by their
      own hash.
- [ ] Run the page checks (`tests/*-check.mjs`) in the Pages workflow: today a push deploys on unit tests alone.

## 5. Reach
- [ ] Is the APK still needed now the web app installs? Dropping it, and perhaps the Windows installer, would make a
      release one step instead of four.
- [ ] Suggestion box (Google Form or GitHub issue form; not decided).
- [ ] A web page link for Ko-fi (https://ko-fi.com/J2Y62A9SV0, voluntary, already in About, the menu and the README).
