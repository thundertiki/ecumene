# Data licences

The app's code is GPL-3.0-or-later (see `LICENSE` at the repo root). Every data source, its licence, and what the
app uses it for. Keep this table, `src/about.ts` and `AGENTS.md` ("Data tiers") in sync.

## Sources

| Source | Licence | Used for | What the licence allows | Blocks selling? |
|---|---|---|---|---|
| [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) 0.2.2, Seshat Global History Databank ([Zenodo](https://zenodo.org/records/24518977), [paper](https://doi.org/10.1038/s41597-025-04516-9)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Tier A: the states of every year from 3400 BC to 1885, and which Wikipedia article each has. **Changes:** totals of empires left out, dates cut at 1885, shapes stored less finely, colours added, four places Timur only raided (Sarai and Astrakhan, Delhi, Ankara, Aleppo) given back to who held them | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| [historical-basemaps](https://github.com/aourednik/historical-basemaps), André Ourednik and contributors | GPL-3.0 | Tier A: peoples and cultures where Cliopatria has no state, and the map of 123,000 BC (about 40 snapshots, 123,000 BC to 1880), simplified, with a few names corrected; also the period names (e.g. "Russian Empire") given to 1886+ polities | Use, change and sell, including commercially, as long as anything built from it is also released under GPL-3.0 with its source and credit | No, but the source must stay open |
| [CShapes 2.0](https://icr.ethz.ch/data/cshapes/), Schvitz, Girardin, Rüegger, Weidmann, Cederman & Gleditsch (2022) | CC BY-NC-SA 4.0 | Tier B borders, day-exact, 1886-01-01 to 2019-12-31; country codes for share links; border-change dates (the marks on the date bar, "what changed") | Copy and adapt with credit, for non-commercial use only, and share changes under the same licence | **Yes**: no ads, paid features, in-app purchases or paid downloads |
| [Natural Earth](https://www.naturalearthdata.com/) admin-0 | Public domain | Tier C present-day borders (2020 on) and the grey land base; the cities of the quiz's pins | Anything, no credit needed | No |
| Natural Earth rivers, lakes, sea-floor bathymetry (10m) and shaded relief (SR_50M) | Public domain | Rivers, lakes, ocean depth shading and hill shading under the borders (present-day physical geography on every date) | Anything, no credit needed | No |
| [Wikidata](https://www.wikidata.org/) | CC0 | Battles, sieges, treaties and city foundings (event dots); Wikipedia article titles and IDs | Anything, no credit needed | No |
| [Wikipedia](https://www.wikipedia.org/) text | CC BY-SA 4.0 | Intro text on each card, collected at build time and credited on the card; its first sentence, shortened, in the quiz | Use and sell with credit and a link to the licence; changed text must be shared under the same licence | No |
| Wikipedia thumbnails (Wikimedia Commons) | Each image has its own licence (CC BY, CC BY-SA, public domain...) | The article's lead image on each card, loaded from Wikimedia when the card opens (hidden if it fails) | Commons only holds images that allow commercial use, but most need per-image credit, which the app does not show yet | No, but a paid version would need per-image credits |
| Pinhasi R, Fort J, Ammerman AJ (2005), [Tracing the Origin and Spread of Agriculture in Europe, PLoS Biology 3(12): e410, Table S1](https://doi.org/10.1371/journal.pbio.0030410) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Spreads, farming: 668 places in Europe and the Near East. **Changes:** one date for each place, stray early dates left out | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| Gangal K, Sarson GR, Shukurov A (2014), [The Near-Eastern Roots of the Neolithic in South Asia, PLoS ONE 9(5): e95714, Appendix](https://doi.org/10.1371/journal.pone.0095714) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Spreads, farming: 216 places from Iran to India. **Changes:** one date for each place, stray early dates left out | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| Silva F, Stevens CJ, Weisskopf A, Castillo C, Qin L, Bevan A, Fuller DQ (2015), [Modelling the Geographical Origin of Rice Cultivation in Asia Using the Rice Archaeological Database, PLoS ONE 10(9): e0137024](https://doi.org/10.1371/journal.pone.0137024) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Spreads, farming: 335 places in Asia with farmed rice. **Changes:** one date for each place, stray early dates left out, only places judged to have farmed rice | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| Russell T, Silva F, Steele J (2014), [Modelling the Spread of Farming in the Bantu-Speaking Regions of Africa, PLoS ONE 9(1): e87854, Table S2](https://doi.org/10.1371/journal.pone.0087854) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Spreads, farming: 88 places from central to southern Africa. **Changes:** one date for each place, stray early dates left out | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| Crema ER, Stevens CJ, Shoda S (2022), [Bayesian analyses of direct radiocarbon dates reveal geographic variations in the rate of rice farming dispersal in prehistoric Japan, Science Advances 8(38): eadc9171; data: github.com/ercrema/yayoi_rice_dispersal](https://doi.org/10.1126/sciadv.adc9171) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Spreads, farming: 196 places in Japan with dated rice grains. **Changes:** one date for each place, stray early dates left out, ages calibrated with IntCal20 | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| Bird D, Miranda L, Vander Linden M and others (2022), [p3k14c, a synthetic global database of archaeological radiocarbon dates, Scientific Data 9: 27; release 2025.07](https://doi.org/10.1038/s41597-022-01118-7) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Spreads, farming: 449 places with dated maize, millet, wheat, barley, rice or sorghum, mostly in the USA and China. **Changes:** one date for each place, stray early dates left out, only dates on crops, ages calibrated with IntCal20 and SHCal20 | Anything; credit is asked for | No |
| ArchaeoGLOBE Project: Stephens L, Fuller D, Boivin N and others (2019), [Archaeological assessment reveals Earth's early transformation through land use, Science 365: 897-902; data: doi.org/10.7910/DVN/CNCANQ and doi.org/10.7910/DVN/CQWUBI](https://doi.org/10.1126/science.aax1192) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Spreads, farming: how common farming was in 146 regions at 10 dates, on the card of a tapped spot. **Changes:** the higher of the ratings for extensive and intensive farming, regions stored as a coarse grid | Anything; credit is asked for | No |
| Klein Goldewijk K, Beusen A, Doelman J, Stehfest E, Utrecht University and PBL (2017, 2023), [History Database of the Global Environment, HYDE 3.3, after Earth System Science Data 9: 927-953](https://doi.org/10.24416/UU01-94FNH0), from [the copy on Zenodo](https://zenodo.org/records/23208896) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) in the files, 4.0 on the page of the data | Spreads, farming: cropland from AD 1 to 2023. **Changes:** the year crops first covered 1% of the land, on a coarser, smoothed grid | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| [Itiner-e](https://doi.org/10.5281/zenodo.17122148), static version 2024: de Soto P, Pažout A, Brughmans T and others (2025), [Scientific Data](https://doi.org/10.1038/s41597-025-06140-z) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Roman roads (`roads.json`). **Changes:** lines simplified to about 1.5 km, joined by kind, dates and names left out | Use, change and sell, with credit, a link to the licence and a note that it was changed | No |
| [Open Sans](https://fonts.google.com/specimen/Open+Sans) glyphs | Apache-2.0 | Map labels (`public/fonts/`) | Use and sell, keep the licence notice | No |
| [DM Sans](https://github.com/googlefonts/dm-fonts) and [Newsreader](https://github.com/productiontype/Newsreader), Latin subsets from Fontsource | SIL OFL 1.1 | Interface text and headings (`src/fonts/`) | Use and bundle, keep the licence notice, do not sell the fonts alone | No |
| [MapLibre GL JS](https://maplibre.org/) | BSD-3-Clause | Rendering the globe | Use and sell, keep the licence notice | No |
| [Mediabunny](https://mediabunny.dev/) | MPL-2.0 | Writing the videos people save | Use and sell; changes to its own files stay under the MPL | No |

Data files with no source named here are GPL-3.0, like the app. A place that cites its own paper or article does so on its card.

Only CShapes blocks monetization. To sell the app or take ads, replace it (tier B would need other day-exact data, or
fall back to Cliopatria's borders by year) and add Wikimedia image credits. The app's code is GPL-3.0 and stays open either way.

## Files in `public/data/`

| Path | Built from |
|---|---|
| `borders/a/` | historical-basemaps, simplified |
| `borders/s/` | Cliopatria (states), historical-basemaps, simplified and corrected (peoples), and peoples with rough outlines (GPL-3.0, marked `drawn`), cut to Natural Earth's land |
| `borders/b/` | CShapes, simplified, with period names added from historical-basemaps |
| `borders/c/` | Natural Earth, simplified |
| `physical.json`, `../bathymetry/`, `../relief/` | Natural Earth rivers and lakes, simplified; its 10m sea-floor depths and shaded relief cut into tiles |
| `events/` | Wikidata |
| `rulers.json` | Wikidata (head of state, capital, with dates; `npm run data:rulers`) |
| `capitals.json` | Wikidata; years Wikidata lacks from Wikipedia (`pipeline/capitals.txt`) |
| `today.json` | Wikidata events, CShapes 2.0 border changes (CC BY-NC-SA 4.0) |
| `quiz.json` | the border files above (who ruled where, how far away others were; CC BY-NC-SA 4.0 for the questions from 1886), Natural Earth cities, first sentences of Wikipedia articles (CC BY-SA 4.0) |
| `human.json` | early human sites and routes, from published estimates; approximate dates (GPL-3.0) |
| `presence.json`, `search.json`, `old-names.json` | the border files above (which dates each name appears in; what a name in an old share link stands for now); `search.json` powers Search |
| `states.json` | Cliopatria's links to Wikipedia and Wikidata |
| `roads.json` | Itiner-e, simplified (`npm run data:roads`) |
| `spreads/farming.json` | the farming lists above, cleaned; which source each place has is in the file |
| `tours/*.json` | tour text, front lines and place marks (GPL-3.0 with the app); facts checked against the linked Wikipedia articles, town coordinates from Wikipedia |
| `wiki/`, `entities.json`, `eras.json` | Wikipedia and Wikidata (titles, intro text, period articles like "Old Kingdom of Egypt" matched by date) |

Because of CShapes, this app and any copy of `borders/b/` (and files built from it: `search.json`, `quiz.json`, parts of
`presence.json`) must stay non-commercial: no ads, paid features or in-app purchases. Dropping CShapes would lift
that, but tier B (1886 to 2019, day-exact) would need other data. Historical-basemaps is GPL-3.0, so a paid copy
would still have to publish its source.
