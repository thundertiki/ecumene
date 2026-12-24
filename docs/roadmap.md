# Roadmap

The ordered plan, proposed by Claude after a review of the whole app on 2026-12-23 (with a design critique by Gemini
Neon). Work top to bottom, one release at a time. Move the one being worked on into `docs/next.md`; done items leave
this list (git keeps them).

What the app does better than others found: day-exact borders 1886-2019, offline, free, honest about precision. What
holds it back: a newcomer meets a map with no story, the event dots have no order of importance, and before 1886 the
map jumps between about 40 snapshots. The plan follows from that.

## 0.8: worth exploring without a tour
- [ ] **Split `src/main.ts`** first (780 lines, nearly all one function): tour control, search, playback and the date
      bar each in a module with the state it owns. Most past bugs were two of these moving the map at once, and every
      item below touches it. No visible change.
- [ ] Run the page checks (`tests/*-check.mjs`) in the Pages workflow: today a push deploys on unit tests alone.
- [ ] **Rank the events.** 8,675 dots, 403 of them for 1914-18, all equal. Weight by the number of Wikipedia language
      editions (Wikidata) and show the top ones first, more as you zoom in.
- [ ] **Cities as dated points:** about 200 historical capitals with the names used then, from mid zoom.
- [ ] **Today in history:** open on a date with something to see (a border change or event on this day). A newcomer now
      always gets 28 July 1914.
- [ ] **Fine date scrub on phones:** long-press the date for a month and day picker.

## 0.9: more stories
- [ ] Tour: European empires 1886-1975. It reuses the colony shading built for World War I.
- [ ] Give the Rome, Mongol and USSR tours places and pins like World War I's.
- [ ] Quiz: "Who ruled here in 1200?" Tap the map, then see the answer.

## 1.0: better borders before 1886
- [ ] Try Cliopatria (CC BY, about 500 different years against our 40 snapshots) in place of historical-basemaps before
      1886, and compare a few dates side by side with Ben. CShapes stays for 1886-2019: it is more exact there. Why, and
      what a paid version would need instead: `docs/market-research.md` 9 and 10. The biggest gain in the data, and the
      biggest job.
- [ ] Period names after 1886 beyond the eight in `pipeline/name-fixes.mjs`; labels such as "Mandatory Palestine (GB)"
      and "Syria (France)" are the snapshots' wording.
- [ ] Clean `pipeline/unmatched.txt`, then give peoples and cultures a plain card without a Wikipedia link.

## Later
- [ ] WWII tour. Wars as dated areas, grown from the tours' blocs and front lines.
- [ ] Load `events.json` (1.1 MB) by era. Keep data files in the offline cache across releases: now each release throws
      the whole cache away.
- [ ] Suggestion box (Google Form or GitHub issue form; not decided). A web page link for Ko-fi
      (https://ko-fi.com/J2Y62A9SV0, voluntary, already in About, the menu and the README).

## Before a store release (Google Play, App Store)
- [ ] The new name, everywhere at once: app id, web address, repo, icon label.
- [ ] Installers again: Ben 2026-12-23, "we don't need the installers right now, maybe when we're almost ready to release
      on Google Play/app store we'll revisit". The Android build still works (`npm run dist:android`); a store needs a
      release key instead of the debug one, and a version number that goes up (it is always 1 now).
- [ ] Free or paid: CShapes allows only a free app (`docs/market-research.md` 9).
