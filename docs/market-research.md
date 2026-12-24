# Data alternatives and competitors

Sellable-data options, competitors and money signals. Read before changing data sources or the strategy in
`docs/roadmap.md`. Figures are from a scan made on 2026-11-07.

Method: the `scanning-game-trends` protocol (dated, sourced, lifecycle-placed), adapted from mobile games to a
history atlas app. Store charts and download figures were not available, so market-size claims are thin. Anything
marked "unverified" was not read on a primary page.

## 1. Data: what could replace CShapes (the only source that blocks monetization)

| Candidate | Licence | Coverage | Fit |
|---|---|---|---|
| **Cliopatria** (Seshat Global History Databank; [GitHub](https://github.com/Seshat-Global-History-Databank/cliopatria), [Zenodo](https://zenodo.org/records/13363121)) | CC BY 4.0 (LICENSE.md and Zenodo records; one aggregator listed a CC BY NC version, not seen on the primary pages) | 3400 BCE to 2024 CE, 1,600+ polities, about 14K shape records, Wikidata IDs, year precision, "frame years" only; 299 MB in v0.2.1 | Strongest candidate. Could replace tier A and tier B in one dataset, and extends to 2024. Loses day-exact borders (1886 to 2019). Needs simplifying; accuracy of modern borders unchecked |
| **OpenHistoricalMap** ([licence](https://wiki.openstreetmap.org/wiki/OpenHistoricalMap/License)) | CC0 by default; some elements CC BY or CC BY-SA (tagged `license=*`) | Community-edited, uneven coverage, strongest for recent history | Possible gap-filler or live layer; check per-element licences |
| **Historical National Boundaries** (U Minnesota, [DRUM](https://conservancy.umn.edu/server/api/core/bitstreams/a7b01df8-5833-4afa-9e83-f7ce2b554b58/content)) | CC BY 3.0 US (per search result; check DRUM terms) | Snapshots c. 1800, 1914, 1918, 1939, 1945, 1970, 1990, 2000 | A commercial-safe stand-in for 1800 to 2000 snapshots, less detail than CShapes |
| **Natural Earth**, **Wikidata** | Public domain, CC0 | Today; events and IDs | Already used |

Not found or unverified: Wikidata start and end dates of countries for a date-exact tier (not searched properly);
the licence of Chronas data; Geacron's data terms (proprietary per AlternativeTo).

**Decided 2026-12-24:** the app stays free and keeps CShapes; Cliopatria joins the snapshots before 1886 (section 10).

## 2. Competitors (lifecycle: a small, fragmented niche; no clear leader found)

| App | What it does | Price / model | Gap |
|---|---|---|---|
| [GeaCron](https://alternativeto.net/software/geacron/) | Year-by-year world map from 3000 BC; web | Freemium, proprietary | Site returned empty to our fetch (unverified); no offline or open data |
| [Chronas](https://freetech4teach.teachermade.com/?p=14522) | Open-source interactive map with 50M data points, user-curated | Free | Unclear if maintained (page needed JavaScript, unverified) |
| OpenHistoricalMap ([Wikipedia](https://en.wikipedia.org/wiki/OpenHistoricalMap)) | Community map with a time dimension | Free, CC0 | Editor-oriented, not a casual app |
| "World History Map: Empires" (Jododdle, iOS) | Timeline of empires 3000 BC to 1900 AD | $9.99 one-off per a third-party report ([listing](https://appshunter.io/ios/topics/historical-maps)); app page not verified | Stops at 1900; iOS only |
| OldMapsOnline - History & Maps (iOS) | Pick a year, see boundaries | Free with ads and IAP; reported buggy | Performance |
| [ArcheoEarth](https://apps.apple.com/app/id6761521522) (iOS) | Map of historical places, audio guides | Free + Premium ($3.99 to $59.99), too few ratings to show | Places, not borders |

Found in searches on 2026-12-23, names and summaries only, none tried: Geographic History: Atlas Map (Android and iOS, from
450 BC, with quizzes), Ancient Atlas (Android, sites), Borders of Time (bordersoftime.com, free, five millennia, guided
tours: the closest to this app), Timelory (53 snapshots from 10,000 BC), Pastlas, NauKron, Histochart. So Android is not
an empty field, and guided tours are not unique; day-exact borders were not claimed by any of them.

## 3. What we could do better

- **Offline, free, fast on Android and iOS** (web app installs; APK sideloads). The paid iOS competitor stops at 1900.
- **Day-exact borders 1886 to 2019** with a "Next change" button and outlined changes: no competitor found does this.
- **Search by name with jump-to-date**, event dots, early-human layer back to 300,000 BC, share links.
- **Gaps to build:** quizzes, compare-two-dates.

## 4. Money signals

- GeoGuessr (owns Seterra): subscription is its main revenue; a Swedish report (March 2026, secondary) says 50% revenue growth and about 190 MSEK profit; Dealroom puts revenue at $10 to 50M. Seterra is estimated at 2M installs, 46K MAU, free with a paid ad-free tier ([AppGoblin](https://appgoblin.info/apps/com.seterra), estimates).
- No reliable figures for history quiz apps. Quizzes plausibly monetize as a subscription or a one-off unlock, but that requires dropping CShapes first.

## 5. Still to check

1. The DRUM licence page and OHM coverage for 1886 to 2019.
2. Google Play and the App Store by hand for competitors' ratings and prices.

## 6. Cliopatria trial

Downloaded v0.2.1 (Zenodo 10.5281/zenodo.23128623, licence field `cc-by-4.0`, `LICENSE.md` says CC BY 4.0) into
git-ignored `pipeline/raw/cliopatria/` (zip 299 MB; `cliopatria_polities_only_v021.geojson` 173 MB). Probes:
`pipeline/probes/cliopatria-stats.mjs <geojson>` and `compare-borders.mjs <geojson> <outdir>` (today's map, Cliopatria
and both combined, side by side as PNGs; `coverage` measures blank land; needs `NODE_OPTIONS=--max-old-space-size=3500`).
Newer: v0.2.2 (2026-11-25, zenodo.org/records/24518977, also CC BY 4.0) adds 34 polities and corrects dates of 138; not tried.

**What it has:** 13,797 shape records, 1,637 polity names, fields `Name, FromYear, ToYear, Area, Type, Wikipedia,
Wikidata, SeshatID, Components, MemberOf`. 508 distinct start years: sparse in antiquity (frame years every 100 to
200 years), then **near-annual from about 1850** (median span of a shape from 1886 on is 2 years). Polities alive:
4 in 3000 BC, 48 in 500 BC, 133 in AD 1000, 141 in 1200 and 1500, 130 in 1800, 79 in 1914, 77 in 1945, 165 in
1990, 195 in 2020 and 2024. A bonus over our data: 2020 to 2024 are covered, and every polity has a Wikipedia and
Wikidata link (could replace our hand-built `entities.json` matching).

**Compared with today's data:**
- 1914: Cliopatria draws 79 polities where CShapes plus period names gives about 124. Colonies are merged into their
  empire (Components/MemberOf), so the 1914 map is coarser but cleaner. Names in brackets, such as "(British Empire)", are an empire's
  total drawn again over its parts (`Components`, `MemberOf`): leave them out, or colonies are counted twice. Canada and
  South Africa are inside British shapes, and Mexico is missing from 1913 to 1919.
- 1945: 77 polities. No land is blank, but Poland, Czechoslovakia, Hungary, Romania and Bulgaria are part of the USSR's
  shape, and Germany and Austria are split among their occupiers.
- 1990: 165 polities, looks complete and accurate at world scale.
- Not day-exact: nothing here replaces CShapes' daily borders, so the "Next change" button and the
  "Changed: Germany" outline would work by year, not by day.
- Size: simplified to 5% with mapshaper (`-simplify 5% keep-shapes`, quantization 1e5), all eras in one TopoJSON is
  16 MB (172,465 intersections could not be repaired). Our whole tier A is 5 MB, so it would need splitting by era
  and a tighter simplification.

**Before 1886, share of land left blank** (Antarctica left out; `compare-borders.mjs ... coverage`):

| Year | Snapshots | Cliopatria |
|---|---|---|
| 800 | 16% | 75% |
| 1200 | 13% | 75% |
| 1500 | 18% | 67% |
| 1700 | 28% | 55% |
| 1850 | 20% | 38% |
| 1880 | 14% | 27% |

What it draws is much closer to the date: its map changes in about 450 different years before 1886, against 44
snapshots. In 750 the snapshot (700) still has Sui China and the Sasanians, both gone a century earlier; in 1250 (1200) it
has no Mongol conquests; in 1860 (1815) Spanish America is still whole. Cliopatria has errors too: a Golden Horde in 1650.

**Verdict:** the better source of states before 1886, not of peoples; from 1886 on clearly weaker than CShapes.

**Unanswered:** accuracy against historians' maps; how common missing years such as Mexico's are.

## 7. Is there anything better? Could we build our own?

**More granular global sources: none found.** CShapes 2.0 calls itself the only global GIS dataset of historical
borders (1886 to 2019, day-exact). Everything else is regional or snapshots: Euratlas (Europe from AD 0, 150 EUR per
layer, commercial licence), Centennia (Europe from 1000), REGIS (Europe 1870 to 2020, regional borders), U Minnesota
Historical National Boundaries (global snapshots 1800, 1914, 1918, 1939, 1945, 1970, 1990, 2000; CC BY 3.0 US),
CHGIS (China) and the Atlas of Historical County Boundaries (US). Not checked: CLIO Atlas, Correlates of War, GeaCron
data (proprietary).

**OpenHistoricalMap:** CC0 and versioned in time, but coverage is uneven (assessed as "very sparse" in 2021; per-country
work exists, e.g. Poland 1815/1939/1945; some 1900 to 1945 country borders exist but several are flagged incomplete).
No bulk download or tile route was found yet.

**Cliopatria paper:** Scientific Data 12, 247 (12 Feb 2025), CC BY, a polity enters only if written sources attest its
location and extent in particular years. No formal accuracy measure found.

**Building our own on top of Cliopatria (hybrid, only if the app were ever paid), cheapest first:**
1. Snap Cliopatria polity start and end years to exact days using Wikidata inception and dissolution dates (CC0).
   Gives day-exact appearance and disappearance of states, not day-exact border shifts.
2. Add a hand-kept set of pipeline override files for known gaps (Eastern Europe in 1945, colonies in 1914), composed from
   Natural Earth admin-1 (public domain) plus cited treaty dates. A few dozen events cover the famous ones.
3. Contribute and consume through OpenHistoricalMap (CC0): fixes help everyone and come back to us.
4. Do not derive from CShapes for a paid build. Its dates are facts, but the border selection is covered by the
   NC-SA licence; get legal advice before reusing even the dates.
Fully hand-built day-exact borders worldwide (1886 to 2019 has well over a thousand CShapes shapes) is a multi-year
job and not realistic for one person without community help.

## 8. Cliopatria + OpenHistoricalMap + Wikidata: enough?

**Wikidata day-precision test** (`pipeline/probes/cliopatria-wikidata-dates.mjs`, queried the Wikidata Query Service
for P571 inception and P576 dissolved dates of Cliopatria's polities):
- 1,420 of 1,637 polities carry a Wikidata id (5 records have none).
- Start date present for 1,144; at day precision for 294 (21%). End date present for 946; day precision 216.
- Polities that end before 2024: 1,231, of which 206 (17%) have a day-precision end date.
- Modern polities (start 1850 or later): 260, of which 166 (64%) have a day-precision start.
- Only P571 and P576 were queried; many states use P580 and P582 (start and end time), so real coverage is
  probably somewhat higher. Not checked.

**Conclusion:** Wikidata can give day-exact births and deaths of states for most modern polities, not all, and says
nothing about border shifts inside a state's life (annexations, treaty transfers). Those stay at year precision
unless added by hand with cited dates.

**OpenHistoricalMap access (from its wiki):** Overpass endpoint `overpass-api.openhistoricalmap.org/api/`; the full
database as planet.osm on Amazon S3; features carry `start_date` and `end_date` (YYYY, YYYY-MM or YYYY-MM-DD) plus
optional `:edtf` range tags; changing shapes are grouped with chronology relations. Licence: CC0 unless a feature's
`license=*` tag says CC BY or CC BY-SA. Not verified: whether Cliopatria (CC BY) may be imported into OHM, how many
countries have 1886 to 2019 borders, or how many OHM boundaries carry `wikidata=*` tags for matching to Cliopatria.

## 9. Correction, and what a paid version would need

**Wikidata dates, rerun with start/end time too (P580, P582):** start date present for 1,187 of 1,420 polities
(84%), end date for 989 of the 1,231 that ended (80%). Most are year or century precision because the sources only
give that; day precision is 295 starts and 218 ends overall, but 166 of 260 (64%) for states that began after 1850.
So Wikidata is not missing dates; it mostly lacks *days* for old states, which also don't exist in the sources.

**Decision: we are not asking the CShapes authors for a licence.**

**OpenHistoricalMap, exactly what a monetized app may use:** features with no `license` tag (CC0, the default) and
features tagged `license=CC BY` (keep the credit). Leave out `CC BY-SA` features (share-alike on the data used) and
anything with another or unclear tag. Natural Earth and Atlas of Historical County Boundaries material inside OHM
is public domain / unrestricted. Contributions we make would be CC0.

**If it were ever paid (not planned, section 10).** Base shapes come from Cliopatria (CC BY 4.0, credit Seshat and link the licence):
antiquity to 2024, replacing historical-basemaps and CShapes. Exact start and end days come from Wikidata
(P571/P580 and P576/P582, CC0), snapping each polity's appearance and disappearance to the day where Wikidata has
one (about two thirds of states since 1850) and to the year otherwise. Names, summaries, links and events keep
coming from Wikipedia and Wikidata. Gaps are fixed in our own pipeline override files with cited treaty dates
and shapes composed from Natural Earth admin-1 (public domain); regions where OpenHistoricalMap is better (filtered
as above) are merged in. What we would fix first: Eastern Europe in 1945, merged colonies in 1914, Mexico 1913 to 1919,
file size (split by era). What we give up: day-exact border shifts inside a state's life, so "Next change" and the
change outline work at year precision. How to earn: free download with an optional paid pack (quizzes, tours) or a
one-off price for the app, plus donations; none of that is possible with CShapes in the data.

**Non-commercial app (what we ship now):** keeps CShapes day-exact borders for 1886 to 2019. It is the best-data
version; the commercial build is a downgrade in date precision for 1886 to 2019 and needs the work above. Donations
(GitHub Sponsors, Ko-fi) are not payment for the data, but CC BY-NC's "non-commercial" is not defined precisely:
keep them voluntary, with no features behind them, and check if it matters.

## 10. Decided: free, and both sources before 1886 (Ben, 2026-12-24)

Chosen after seeing the maps side by side for 750, 1250, 1650, 1860, 1914 and 1945.

1. **Will it ever cost money? No: free, donations only.** That keeps CShapes, whose day-exact borders and separate colonies
   Cliopatria can't match. It rules out a price, ads and paid extras; donations stay voluntary with nothing behind them.
2. **Which borders before 1886? Both combined:** Cliopatria's states, and in the land it leaves empty the peoples and
   cultures from the snapshots, drawn fainter. Cliopatria alone would blank most of Africa, Siberia, Australia and North
   America for long periods; the snapshots alone can be decades out of date.

| Dates | Now | Decided | If it were ever paid |
|---|---|---|---|
| Before 1886 | historical-basemaps, 44 snapshots | Cliopatria, with the snapshots' peoples in its gaps | the same |
| 1886 to 2019 | CShapes, exact to the day | CShapes | Cliopatria by year, with the fixes in section 9 |
| From 2020 | Natural Earth, present day | the same | Cliopatria to 2024 |

Both sources before 1886 allow a paid app (CC BY 4.0, and GPL-3.0 with the source open), so changing answer 1 later
would only mean replacing 1886 to 2019.

## Names (2026-12-23)

Checked: Apple's US store and Google Play for the same name, `.com` and `.app` at the registries (RDAP), and preliminary USPTO software trademark web searches.

**Chosen:** **Ecumene** (`/ˈɛk.jʊˌmiːn/`, "EK-yoo-meen" — Greek *oikouménē*, "the inhabited world"; human-centered and materialist without fantasy or kitsch). Stores: none (closest are *Ecumeni* church app and *Ekumen* utility). Domains: `ecumene.app` free, `ecumene.com` taken. Trademarks: no active USPTO software mark (*Ecumen* is a senior-care org in healthcare/housing). Keeping the original globe icon for now; byline to be decided later.

| Name | Stores | .com | .app | USPTO (preliminary) |
|---|---|---|---|---|
| **Ecumene** (chosen) | none | taken | free | clear (*Ecumen* in senior care) |
| World by Date | none | free | free | clear |
| World by Year | none | taken | free | clear |
| Worldplot | none | taken | free | clear |
| World Redrawn | none | free | free | clear |
| Shifting Frontiers | none | free | free | clear |
| Frontiers of Time | none | free | free | clear |
| Tracing Frontiers | none | free | free | clear |
| Old Frontiers | none | free | free | clear |
| Vanished Borders | none | free | free | clear |
| Bygone Borders | none | free | free | clear |
| Once Were Empires | none | free | free | clear |
| Shifting Borders | none | taken | free | clear |
| Peopled Earth | none | free | free | clear |
| Peopled World | none | free | free | clear |
| World We Made | none | taken | free | clear |
| Material Atlas | none | taken | free | clear |
| World in Time | none | taken | free | clear |
| Shaped Earth | none | taken | free | clear |
| Any Year | none | taken | free | clear |
| Whenworld | none | taken | free | not checked |
| Yesterlands | none (Yesterland is a Disneyland history site) | taken | free | not checked |

Out: Atlas of Then (a site under that name went up in December 2026), Chronoglobe, Epoch Atlas, WhereWhen, Redrawn, Annum, Tempora, Aevum, Atlas of Eras, Human Atlas, Earthworks, World Survey, YearMap (apps/games), Ortelius (`.com`/`.app` taken), Worldsearch (`.com`/`.app` taken, "Word Search" collision), Every Frontier (used by *Every*), Worldtrace (`.com`/`.app` taken, *WorldTracer* collision), Human Ground (USPTO filing).
