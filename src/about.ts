// About dialog: what the app is, how precise the borders are, and every data source's license.
export const ABOUT = `
<h2>About Ecumene</h2>
<p>Pick a date to see the world's political borders at that moment. Tap a country for details.</p>
<p><b>How precise is it?</b> Before 1886 the map shows the states of the year you pick. Where no state is
recorded, it shows peoples and cultures in fainter colours: their areas are rough and come from the nearest earlier of
about 40 world maps. Where that map shows nobody, a people from a map up to 400 years older stands in, fainter still, or
from further back for those known to have stayed; its card says how old. Land that is still empty shows peoples known from archaeology, languages and
written sources, with rough outlines on purpose; their card says so. Land without colour was ice, had nobody yet, or has no entry. From 1886 to 2019 borders change on the exact day. After 2019 the map shows
present-day borders. Ancient borders are approximate.</p>
<h3>Sources</h3>
<ul>
  <li><a href="https://github.com/Seshat-Global-History-Databank/cliopatria" target="_blank" rel="noopener">Cliopatria</a>
    0.2.2, Seshat Global History Databank (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank"
    rel="noopener">CC BY 4.0</a>): states from 3400 BC to 1885. Changes: totals of empires left out, shapes
    stored less finely, four places Timur only raided given back to who held them.</li>
  <li><a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener">historical-basemaps</a>
    by André Ourednik and contributors (GPL-3.0): peoples and cultures before 1886, and the map of 123,000 BC. Changes: wrong names and places corrected, peoples of older maps cut to fit newer ones.
    Simplified, and a few names corrected.</li>
  <li><a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener">CShapes 2.0</a>,
    Schvitz et al. (2022), ETH Zürich (CC BY-NC-SA 4.0): borders 1886–2019. Simplified.</li>
  <li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (public domain):
    present-day borders and land, the cities of the quiz, sea-floor depths, rivers, lakes and hill shading (today's, on every date).</li>
  <li><a href="https://www.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a> summaries (CC BY-SA 4.0; the quiz shortens their first sentence) and
    <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a> (CC0).</li>
  <li>Map rendering: <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre GL JS</a>; labels in
    Open Sans (Apache-2.0); text in DM Sans and Newsreader (SIL OFL 1.1). Videos are written by
    <a href="https://mediabunny.dev/" target="_blank" rel="noopener">Mediabunny</a> (MPL-2.0).</li>
  <li>A video you save names its sources in the picture. With borders between 1886 and 2019 in it, it falls under the licence of
    CShapes: share it with that credit and under the same terms, not for commercial use.</li>
</ul>
<h3>Deep time and layers</h3>
<ul>
  <li>Before 3000 BC the ruler moves in 100- and 1,000-year steps back to 300,000 BC. Maps that far back show the
    rough ranges of human species and early cultures, and are speculative.</li>
  <li>The early-humans layer marks key sites and schematic migration routes, from the first Homo sapiens in Africa
    to the settlement of New Zealand. Dates are approximate and several are debated.</li>
  <li>Battles, sieges, treaties and the founding of large cities come from Wikidata (CC0), shown within a few years
    of the chosen date (25 years before 1500, 5 before 1886, 1 after). From far away only the best-known ones show, by
    how many languages have a Wikipedia article about them; zoom in for the rest.</li>
  <li>White dots, once you zoom in, are about 300 capitals under the name they had then. Their
    names and years come from Wikidata and Wikipedia, and a capital whose years were not found there is left out. So a missing
    one does not mean there was none.</li>
  <li>Without a link to a date, the app opens on a day when something happened on today's date: a battle, siege, treaty or
    founding, or a change of borders since 1886.</li>
</ul>
<h3>Roman roads</h3>
<p>From AD 100 to 400 the Roads button shows the roads of the Roman Empire: main roads, and closer by the others. They are all roads known from about 300 BC to AD 300
together, as few have a date. About nine tenths of their length is an estimate of the course; the stronger lines are certain.
  <a href="https://doi.org/10.5281/zenodo.17122148" target="_blank" rel="noopener">Itiner-e</a>, de Soto, Pažout, Brughmans and others (2025)
  (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>). Changes: simplified.</p>
<h3>Spreads</h3>
<p>A dot is a place with the first firm evidence of farming there, not the day everybody near it farmed. The coloured land
lies within about 400 km of a dated place, with farming moving 1.1 km a year from it, or, from AD 1 on, is land where crops had come to cover
1% of the ground. That cropland is an estimate, rougher the further back it goes. Before AD 1, grey land has no dated place in these lists; it
does not mean that nobody farmed. The lists are full in Europe and thin in Africa and South America. Dates far earlier than all others around them are left out.</p>
<ul>
  <li>Pinhasi R, Fort J, Ammerman AJ (2005), <a href="https://doi.org/10.1371/journal.pbio.0030410" target="_blank" rel="noopener">Tracing the Origin and Spread of Agriculture in Europe, PLoS Biology 3(12): e410, Table S1</a>
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>): 668 places in Europe and the Near East. Changes: one date for each place, stray early dates left out.</li>
  <li>Gangal K, Sarson GR, Shukurov A (2014), <a href="https://doi.org/10.1371/journal.pone.0095714" target="_blank" rel="noopener">The Near-Eastern Roots of the Neolithic in South Asia, PLoS ONE 9(5): e95714, Appendix</a>
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>): 216 places from Iran to India. Changes: one date for each place, stray early dates left out.</li>
  <li>Silva F, Stevens CJ, Weisskopf A, Castillo C, Qin L, Bevan A, Fuller DQ (2015), <a href="https://doi.org/10.1371/journal.pone.0137024" target="_blank" rel="noopener">Modelling the Geographical Origin of Rice Cultivation in Asia Using the Rice Archaeological Database, PLoS ONE 10(9): e0137024</a>
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>): 335 places in Asia with farmed rice. Changes: one date for each place, stray early dates left out, only places judged to have farmed rice.</li>
  <li>Russell T, Silva F, Steele J (2014), <a href="https://doi.org/10.1371/journal.pone.0087854" target="_blank" rel="noopener">Modelling the Spread of Farming in the Bantu-Speaking Regions of Africa, PLoS ONE 9(1): e87854, Table S2</a>
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>): 88 places from central to southern Africa. Changes: one date for each place, stray early dates left out.</li>
  <li>Crema ER, Stevens CJ, Shoda S (2022), <a href="https://doi.org/10.1126/sciadv.adc9171" target="_blank" rel="noopener">Bayesian analyses of direct radiocarbon dates reveal geographic variations in the rate of rice farming dispersal in prehistoric Japan, Science Advances 8(38): eadc9171; data: github.com/ercrema/yayoi_rice_dispersal</a>
    (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>): 196 places in Japan with dated rice grains. Changes: one date for each place, stray early dates left out, ages calibrated with IntCal20.</li>
  <li>Bird D, Miranda L, Vander Linden M and others (2022), <a href="https://doi.org/10.1038/s41597-022-01118-7" target="_blank" rel="noopener">p3k14c, a synthetic global database of archaeological radiocarbon dates, Scientific Data 9: 27; release 2025.07</a>
    (<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>): 449 places with dated maize, millet, wheat, barley, rice or sorghum, mostly in the USA and China. Changes: one date for each place, stray early dates left out, only dates on crops, ages calibrated with IntCal20 and SHCal20.</li>
  <li>ArchaeoGLOBE Project: Stephens L, Fuller D, Boivin N and others (2019), <a href="https://doi.org/10.1126/science.aax1192" target="_blank" rel="noopener">Archaeological assessment reveals Earth's early transformation through land use, Science 365: 897-902; data: doi.org/10.7910/DVN/CNCANQ and doi.org/10.7910/DVN/CQWUBI</a>
    (<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>): how common farming was in 146 regions at 10 dates, on the card of a tapped spot. Changes: the higher of the ratings for extensive and intensive farming, regions stored as a coarse grid.</li>
  <li>Klein Goldewijk K, Beusen A, Doelman J, Stehfest E, Utrecht University and PBL (2017, 2023), <a href="https://doi.org/10.24416/UU01-94FNH0" target="_blank" rel="noopener">History Database of the Global Environment, HYDE 3.3, after Earth System Science Data 9: 927-953</a>
    (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>): cropland from AD 1 to 2023. Changes: the year crops first covered 1% of the land, on a coarser, smoothed grid.</li>
  <li>45 more places and the 8 starting points: each from the paper or article on its card, positions approximate.</li>
</ul>
<h3>Names and summaries</h3>
<ul>
  <li>From 1886, names are matched to the period from the historical-basemaps snapshots, so 1914 shows the
    Russian Empire rather than Russia. They change when a snapshot changes, which is not always the exact day.</li>
  <li>The ruler and capital on a card come from Wikidata, which lists them for about a quarter of polities and
    mostly for modern states. A missing line means Wikidata has no dated entry, not that there was none.</li>
  <li>Wikipedia summaries were collected when the app was built and describe each place overall.</li>
</ul>
<h3>Tours</h3>
<ul>
  <li>The facts in the guided tours are checked against the linked Wikipedia articles. Each stop
    shows how precise its borders are, as everywhere else. Front lines are approximate.</li>
</ul>
<p>Free and open source (GPL-3.0). Non-commercial.
  <a href="https://ko-fi.com/J2Y62A9SV0" target="_blank" rel="noopener">Support on Ko-fi</a> (a voluntary tip; nothing is locked behind it).</p>
<form method="dialog"><button>Close</button></form>`;

export function initAbout() {
  const dlg = document.getElementById('about') as HTMLDialogElement;
  dlg.innerHTML = ABOUT;
  document.getElementById('about-btn')!.addEventListener('click', () => dlg.showModal());
}
