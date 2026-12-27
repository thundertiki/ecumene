# How things spread: the Spreads button, with farming first

Ben picked on 2026-12-27, from pictures on the real map: dated places with a moving front ("B plus the best of A and C"), farming first, and "both"
ways in: a button on the map now, a short tour for each subject later. Also: "Make sure we track these for attribution".

## Goal
Open Spreads, pick Farming, drag the date: places light up at the date of their first firm evidence, and a bright front moves over the land. The
same code and data format then take the next subject as mostly data.

## The look
![whole globe](globe-spreads-farming/look.jpg) ![near](globe-spreads-farming/look-near.jpg) ![phone](globe-spreads-farming/look-phone.jpg)
![starting points, from another mock-up](globe-spreads-farming/starting-points.jpg)

Farming in 5500 BC (phone: 4000 BC). The dots in China, Egypt and Sudan here are partly stand-ins placed from memory: take none of them over.
- **Under it:** country and people colours go off, land stays grey with its hills. States keep a thin pale outline (`#dfe6ef`, 38%) and their
  names at 80%; peoples, early-human sites and routes hide. Events stay the visitor's choice.
- **Land near a dated place** is filled by how long ago it was reached: `#c3dc78` for the newest 1,000 years, then `#9dbf5f`, `#7da251`, `#668747`,
  `#566f42`, `#4a603f`, a step per 1,000 years. Its outer edge is the front: 1.5 px `#f2ffcf` over a 9 px glow.
- **Dots:** white and larger if reached in the last 500 years, small `#dfeab8` before. Names from about zoom 3.5, the best known first.
- **Starting points** (from look C): a larger ringed dot with a name (Fertile Crescent, Yangtze, Yellow River, Mexico, Andes, Sahel, New Guinea,
  eastern North America). No arrows: they would be drawn by hand.
- **Tap** a dot: its name, date, what was found, its source. Tap land: how common farming was in that region at the nearest rated date
  before (look A's data): "Common here by 4050 BC, as rated by archaeologists".
- **Legend card** under the title: subject, one line on what a dot means, three keys, ✕. On a phone it takes the width under the top bar.
- **The line under the date:** "First firm evidence of farming by 5,500 BC · 283 dated places".
- **The button:** Spreads, beside Events. It opens the list of subjects in the one sheet; a link carries the subject (`#-5499&spread=farming`, say).

## What it must say
- A dot is the first firm evidence at a place, not the day everyone there farmed. The filled land is "within about 400 km of a dated place", worked out by us.
- Grey land means no dated place in these lists, not that nobody farmed. The lists are full in Europe and thin in Africa and South America.

## One format for every subject (a proposal)
A new folder `spreads` in `public/data/`: its `index.json` lists the subjects; `<id>.json` is loaded when one is opened:
- `id`, `title`, `dot` (what a dot means, in a sentence), `from`, `to`, `unit` (`year` or `day`).
- `sources`: id to `{credit, title, url, licence, licenceUrl, changed}`. Every place, starting point and rating names one; a test fails when one does not, or
  when a source is missing from `LICENSES.md` or About.
- `places`: `[name, lon, lat, year, plus or minus, kind, source]`. `kinds`: what was found (wheat and barley, rice, maize...).
- `starts`: `{name, at, year, note, wiki, source}`.
- `front`: `{km, kmPerYear, step}` and the shapes made from them in the pipeline.
- `rated` (optional): regions with a level per date, for the tap card.

A subject without a front (universities, say) leaves `front` out and is dots only.

## Drawing
- `src/mesh.ts` already takes shapes with a first and a last date and a colour each, and `src/sweep.ts` picks them by date on the graphics card. The land
  reached in one step, cut into dated copies (bright for its first 1,000 years, the next shade after that...), then needs no new shader. The front line
  is the outline of all land reached so far, one shape per step.
- Sizes in the mock-up with 500-year steps: front shapes 170 kB, places 25 kB, rated regions 140 kB, all gzipped. Steps of 100 years
  move better; measure the size and simplify the coasts (or clip to the land already loaded).
- The front in the mock-up: a 0.5 degree grid, arrival = the earliest of (a place's year + distance / 1.1 km a year) within 420 km, smoothed, cut to
  land. Working code: `pipeline/probes/farming-sites.py` (Python; the pipeline is Node, so port it or call it like `pipeline/relief.py`).
- The ruler's marks and the strip's heights can count newly reached places while a subject is open; ‹ and › then go to the next date with one.

## Sources
Checked at the source on 2026-12-27, files opened and read. Credit lines are ready for `public/data/LICENSES.md` and `src/about.ts`; all are changed for
this app (strays dropped, one date per place).

| Id | Credit | Licence | What it gives |
|---|---|---|---|
| `pinhasi` | Pinhasi R, Fort J, Ammerman AJ (2005), Tracing the Origin and Spread of Agriculture in Europe, PLoS Biology 3(12): e410, https://doi.org/10.1371/journal.pbio.0030410, Table S1 | CC BY 4.0 | 765 places, Europe and the Near East, calibrated BP (`.st001`, xls) |
| `gangal` | Gangal K, Sarson GR, Shukurov A (2014), The Near-Eastern Roots of the Neolithic in South Asia, PLoS ONE 9(5): e95714, https://doi.org/10.1371/journal.pone.0095714, Appendix | CC BY 4.0 | about 380 places, Iran to India, years BC (`.s002`, PDF: tables S2, S4, S5) |
| `rice` | Silva F, Stevens CJ, Weisskopf A, Castillo C, Qin L, Bevan A, Fuller DQ (2015), Modelling the Geographical Origin of Rice Cultivation in Asia Using the Rice Archaeological Database, PLoS ONE 10(9): e0137024, https://doi.org/10.1371/journal.pone.0137024 | CC BY 4.0 | 470 places, Asia (`.s001`, zipped KML); keep `Cultivation ?` = TRUE |
| `bantu` | Russell T, Silva F, Steele J (2014), Modelling the Spread of Farming in the Bantu-Speaking Regions of Africa, PLoS ONE 9(1): e87854, https://doi.org/10.1371/journal.pone.0087854, Table S2 | CC BY 4.0 | 107 places, central to southern Africa, calibrated BP (`.s006`, docx) |
| `japan` | Crema ER, Stevens CJ, Shoda S (2022), Bayesian analyses of direct radiocarbon dates reveal geographic variations in the rate of rice farming dispersal in prehistoric Japan, Science Advances 8(38): eadc9171, https://doi.org/10.1126/sciadv.adc9171; data: https://github.com/ercrema/yayoi_rice_dispersal | CC BY 3.0 (its README) | dated rice grains, 218 places in Japan (`R14CDB.csv`; file not opened) |
| `p3k14c` | Bird D and others (2022), p3k14c, a synthetic global database of archaeological radiocarbon dates, Scientific Data 9: 27, https://doi.org/10.1038/s41597-022-01118-7; release 2025.07, https://zenodo.org/records/16394072 | CC0 for the data (its README); credit asked | dates on maize at 784 places, nearly all in the USA (put at the middle of their county), pearl millet at 44 in Africa |
| `archaeoglobe` | ArchaeoGLOBE Project: Stephens L and others (2019), Archaeological assessment reveals Earth's early transformation through land use, Science 365: 897-902, https://doi.org/10.1126/science.aax1192; data: https://doi.org/10.7910/DVN/CNCANQ and https://doi.org/10.7910/DVN/CQWUBI | CC0; credit asked | how common farming was in 146 regions at 10 dates, 8050 BC to AD 1850, from 255 archaeologists |

PLoS files: `https://journals.plos.org/plosone/article/file?type=supplementary&id=<doi><ending>` (`plosbiology` for the first). Harvard Dataverse was
down that day: the same two files are in https://github.com/benmarwick/ArchaeoGLOBE at commit `c724f08a07ecc49fa7797455f9c35d497f4fef88`, folder `analysis/data/raw-data`. The regions are in
Eckert IV and join on `Archaeo_ID` (`World_ID` is something else); farming = the higher of `EXAG*` and `INAG`; the table is Latin-1.

## Traps found while drawing it
- **Stray early dates.** Straight from the lists Britain farms in 5700 BC (really about 4000), Arabia in 7700 BC (herders), and the Bantu
  list has layers from 5900 BC, long before farming there. The mock-up dropped dates with fewer than two others within 450 km and 400 years, all of Britain
  before 4100 BC, southern Arabia before 3500 BC and the Bantu list before 1500 BC. That rule also drops true firsts (Shangshan, Ganj Dareh): keep a short list of
  exceptions with a source each. The rated regions are a second check: a dot long before its region's first "minimal" is suspect.
- Hunters' villages before about 9500 BC are in the Near East lists; the mock-up starts at 9600 BC.
- p3k14c ages are not calibrated (needs IntCal20 and SHCal20), and the oldest maize dates in it are doubtful.
- Names in the lists have broken letters and double spellings.

## Steps
1. Pipeline: read the lists, calibrate p3k14c, clean, one earliest date per place, write `farming.json`. A test holds known arrivals: Greece by 6500 BC,
   central Europe by 5400 BC, Britain about 4000 BC, southern Africa in the first centuries AD.
2. Fill the holes with sourced places, 30 to 50 by hand, each with a paper or Wikipedia article: Mexico, Central and South America, West Africa,
   Ethiopia, New Guinea, the Pacific, northern China's millet, Korea. No open list was found for these.
3. The front and its shapes; the layer; the button, list, legend, tap card, link and the line under the date.
4. Attribution: rows in `LICENSES.md`, a "Spreads" part in About, the source on each dot's card, and the test that ties them together.
5. `docs/ui.md`, `docs/pipeline.md` and `AGENTS.md`; the page checks the change touches.

## Later subjects, in the suggested order (each a card of its own)
All are lists of dated places, so they fit this look. Licences read on 2026-12-27; files not opened.

| Subject | Source | Licence | Note |
|---|---|---|---|
| The Black Death | Hotham T (2026), The Plague Years, https://zenodo.org/records/24136717 (`black_death_first_wave.csv`, 195 towns), built on Büntgen and Ginzler, https://doi.org/10.16904/envidat.181 | tables ODbL (share alike), as the EnviDat file | year only; first record, not arrival |
| Early Islam | Nol H (2021), Early Islamic Mosques Database, Open Context, https://opencontext.org/projects/95b1ef01-9ccb-4484-b0f2-540f4dc54672 | CC BY 4.0 | to the early 900s; mosques, not believers |
| Printing | British Library, Incunabula Short Title Catalogue data release 2025, https://doi.org/10.23636/k903-md30 | CC BY-NC 4.0: fine while the app is free, a second block to selling beside CShapes | first press per town to be worked out |

Not searched, or no open data found: Buddhism beyond one region of India, Christianity's bishoprics, languages over time, writing, bronze, iron, railways.

## How others do it (looked at 2026-12-27, page texts only)
- Faith Maps (the-epoch-institute.org): one faith at a time on a globe, a strong and a faint glow, arrows, a star where it began, compare two. Closest to this.
- IASNOVA's farming map: seven steps, shaded homes of farming, arrows. ChronoAtlas: a Spreads layer with plague, printing and faith; no sources named on its page.
  HistoryOfAtlas (MIT): religions as dated steps. Chronogaia: not found.
- None was seen to show the dated places behind its areas: that is what this adds.

## Done when
Dragging from 9600 BC to today moves the front smoothly, every dot names its source, the sources are in `LICENSES.md` and About, tests pass, and Ben has seen it
before it goes live.
