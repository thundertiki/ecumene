# How technologies, cultures, religions and languages spread

A design session: it decides what to build and in which order, and builds nothing.

## Goal
Pick a subject (farming, iron, writing, Buddhism, Islam, printing...) and watch it spread over the globe as the date moves.
Ben 2026-12-27: "I'd also love for this app to be able to look at things like spread of technologies and cultures and religions. I know
those are big builds." Then: "And languages for that matter; and anything else that would be interesting".

## Facts
- The map shows one thing now, who holds or lives on the land. A spread is a second subject over or in place of it, and it overlaps:
  several religions in one city, iron and bronze side by side.
- Parts to reuse: `src/routes.ts` (curves with a date), the dated sites of `human.json`, `src/sweep.ts` (areas that change fast with the
  date), tours, hand-drawn areas with a source.
- Found in a first search on 2026-12-27 (search results only; licences to be checked at the source):
  - Religions: no open set of areas by century was found. Seshat has facts per state, with conflicting licences; the Database of
    Religious History has entries by group and place. A state's religion is not where its believers lived.
  - Farming: radiocarbon collections, p3k14c (CC0, worldwide), one of the western Mediterranean with 3,416 sites (CC BY 4.0). Metals: partial, by region.
  - Languages: Glottography has open areas for some 5,300 languages, at contact and today, not over time.
  - Chronogaia and HistoryOfAtlas try similar things: look at them first.
- Writing and printing: nothing searched yet.

## Candidates (ideas, sources not checked)
| Kind | Subjects |
|---|---|
| Ideas and faith | Buddhism, Christianity, Islam, printing, universities, votes for women, the end of slavery |
| Languages and writing | Indo-European, Bantu, Austronesian, Arabic, Latin; alphabets, Chinese characters |
| Food and animals | farming, the horse, maize and potatoes after 1492, coffee, tea, sugar |
| Technology | bronze, iron, the wheel, paper, gunpowder, railways, electricity |
| Sickness | the Black Death, smallpox in the Americas, cholera, the flu of 1918 |
| Movement and trade | the Silk Road, the slave trade, the Polynesian voyages, the great migrations of the 1800s |
| Towns | the largest cities by date |

## To settle
1. What a spread looks like: an area that grows, dated first places with a front between them, routes, or a mix. Mock up two or three on the real map.
2. How it says what is known: first firm evidence at a place is not the same as everyone there using it.
3. How a visitor gets to it: its own view, a choice on the map, or a tour.
4. One data format for all subjects, so the next one is mostly data.
5. The first subject, with the best data and story (farming looks best supported), then the order of the rest.

## Done when
Ben has picked a look and a first subject from pictures on the real map, the sources and licences for that subject are checked, and a card
with its plan is queued for the build.
