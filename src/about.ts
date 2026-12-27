// About dialog: what the app is, how precise the borders are, and every data source's license.
const HTML = `
<h2>About Ecumene</h2>
<p>Pick a date to see the world's political borders at that moment. Tap a country for details.</p>
<p><b>How precise is it?</b> Before 1886 the map shows the states of the year you pick. Where no state is
recorded, it shows peoples and cultures in fainter colours: their areas are rough and come from the nearest earlier of
about 40 world maps. Where that map shows nobody, a people from a map up to 400 years older stands in, fainter still, or
from further back for those known to have stayed; its card says how old. Land that is still empty shows peoples drawn by hand from archaeology, languages and
written sources, with rough outlines on purpose; their card says so. Land without colour was ice, had nobody yet, or has no entry. From 1886 to 2019 borders change on the exact day. After 2019 the map shows
present-day borders. Ancient borders are approximate.</p>
<h3>Sources</h3>
<ul>
  <li><a href="https://github.com/Seshat-Global-History-Databank/cliopatria" target="_blank" rel="noopener">Cliopatria</a>
    0.2.2, Seshat Global History Databank (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank"
    rel="noopener">CC BY 4.0</a>): states from 3400 BC to 1885. Changed for this app: totals of empires left out, shapes
    stored less finely.</li>
  <li><a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener">historical-basemaps</a>
    by André Ourednik and contributors (GPL-3.0): peoples and cultures before 1886, and the map of 123,000 BC. Changed for this app: wrong names and places corrected, peoples of older maps cut to fit newer ones.
    Simplified, and a few names corrected.</li>
  <li><a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener">CShapes 2.0</a>,
    Schvitz et al. (2022), ETH Zürich (CC BY-NC-SA 4.0): borders 1886–2019. Simplified for this app.</li>
  <li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (public domain):
    present-day borders and land, sea-floor depths, rivers, lakes and hill shading (today's, on every date).</li>
  <li><a href="https://www.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a> summaries (CC BY-SA 4.0) and
    <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a> (CC0).</li>
  <li>Map rendering: <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre GL JS</a>; labels in
    Open Sans (Apache-2.0); text in DM Sans and Newsreader (SIL OFL 1.1).</li>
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
  <li>White dots, once you zoom in, are about 300 capitals under the name they had then. The list is hand-picked; the
    names and years come from Wikidata and Wikipedia, and one whose years were not found there is left out. So a missing
    capital does not mean there was none.</li>
  <li>Without a link to a date, the app opens on a day when something happened on today's date: a battle, siege, treaty or
    founding, or a change of borders since 1886.</li>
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
  <li>Guided tours are written for this app; their facts are checked against the linked Wikipedia articles. Each stop
    shows how precise its borders are, as everywhere else. Front lines are drawn by hand and are approximate.</li>
</ul>
<p>Free and open source (GPL-3.0). Non-commercial.
  <a href="https://ko-fi.com/J2Y62A9SV0" target="_blank" rel="noopener">Support on Ko-fi</a> (a voluntary tip; nothing is locked behind it).</p>
<form method="dialog"><button>Close</button></form>`;

export function initAbout() {
  const dlg = document.getElementById('about') as HTMLDialogElement;
  dlg.innerHTML = HTML;
  document.getElementById('about-btn')!.addEventListener('click', () => dlg.showModal());
}
