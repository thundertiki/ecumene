# Guided tours

What a tour is, the rules for its text and what is still to build. Read before writing or changing a tour.

## How they work
- One hand-written `public/data/tours/<id>.json` per tour, listed in `public/data/tours/index.json`; the schema is
  the types and `validateTour` in `src/tours.ts`.
- Step-through, no autoplay. Each section intro and item sets date and camera, and optionally highlight, bloc
  shading, treaty lines (`arrows`), front lines, marked places and flat view. Bloc membership follows the stop's date; neutrals are unshaded.
- Polity refs: CShapes `gwcode` from 1886 to 2019, before that the name on the map (the same
  convention as share links).
- The tour closes on ✕, a date changed by hand, or a search, and must leave the map as it was (projection, shading,
  filters, padding). `#tour=<tour>/<stop>` links straight to a stop.

## Rules
- Ben reads the tour text before release.
- No text that shoehorns ideology: no flourishes or sentences added for "vibes" (see Tone).
- No unhedged figures, and no disputed claims stated as fact.
- No runtime calls to other sites. Links that open Wikipedia in a new tab are fine.
- Web research is allowed at build time. Check every fact and figure against the item's linked Wikipedia article
  (and its cited sources where the article is unclear); the `wiki` link is the item's source, so there is no
  separate citation field.
- Tour text is our own writing. A new data source needs a row in `public/data/LICENSES.md`.

## Tone (rule for all tour text)
Explain causes concretely and plainly. Use material causes (economic, imperial, territorial, demographic) where
they are the real explanation, and individuals and diplomacy as the decisions made within those conditions. Argue
the explanation directly; do not label it as a school ("Marxist") or attribute it to one group's view. No
flourishes, no sentences that exist only to make a point, no focus on any one class unless it is the subject.
Hedge figures ("about 700,000"), word disputed claims as claims ("Falkenhayn later claimed"), and say how precise
the borders are wherever a date is shown (e.g. "Borders in AD 400").

Write all tour text to the standard of the agreed samples at the end of this doc.

## Checks
`npm run check:tours` (data: refs exist on the map at each stop's date) and `node tests/tours-ui-check.mjs` (uses
`tests/fixtures/sample-tour.json`).

## World War I tour (released in 0.7.0, 57 stops, 1879-1923)
- Six sections: causes, 1914, 1915-16, 1917, 1918, the peace. Each stop where a state joins or leaves is `alliances`.
- `blocs`: every state that declared war, by date (Wikipedia, "Declarations of war during World War I"); `to` is the
  day after an armistice was signed. Colonies follow the power that ruled them (`blocLookup`); `neutral` lists the
  protectorates that stayed out (Afghanistan, Bhutan).
- `places`: coordinates from each town's Wikipedia article, names as used then. A stop's `pin` is what it is about,
  `towns` are for orientation.
- `fronts`: joined by hand through the places the articles name (Western Front and Eastern Front, Race to the Sea,
  Hindenburg Line), so each label says "approximate". No line is drawn for 1918, since no article used gives one.
- The map differs from the text at some stops, and the text says so (Brest-Litovsk).

## Colonial empires tour (45 stops, 1880-1975)
- Six sections: the scramble for Africa, new powers, the mandates and the largest extent, Asia, Africa, the last empires. It
  covers the European powers, the United States and Japan.
- `blocs`: the ten ruling powers from 1886 on, each with only itself as member; colonies, protectorates and mandates follow
  their `owner` in CShapes. Mandates held by South Africa and Australia stay grey. `neutral` keeps the zones occupied after the
  Second World War (Germany, Korea) and Iceland out of the colours. `rest` is the legend's name for what is grey.
- The map differs from the text at some stops, and the text says so: the Boer republics (to 1910), Manchukuo, Ethiopia
  1936-41, Japan's conquests, Indonesia from 1945, Vietnam from May 1954, Tunisia from January 1956.

Later: WWII. Not planned: a tour editor, translations, autoplay.

## Agreed sample text
On 2026-12-21 Ben had the outbreak and Franco-Russian samples reworded to match Wikipedia (dates and 'eleven nationalities'); Verdun's casualties and the Somme were corrected on 2026-12-23, also with his yes.

**The outbreak of WWI** — By 1914 the great powers had divided most of Africa and much of Asia between them. By some
measures, such as steel output, Germany's industry had overtaken Britain's, but its empire was small, and its attempts
to expand, in Morocco in 1905 and 1911 and in a naval race with Britain, are seen by some historians as having pushed
Britain closer to France and Russia. Austria-Hungary, ruling eleven officially recognised nationalities, saw Serbia's
support for South Slav nationalism as a threat to its existence. When a Bosnian Serb student killed Archduke Franz
Ferdinand on 28 June, Vienna saw a chance to crush Serbia, and Kaiser Wilhelm promised Germany's backing on 5 July.
Russia began preparing for war on 25 July and ordered general mobilisation on 30 July to support Serbia. Germany's war
plan assumed a two-front war and called for defeating France quickly, through Belgium, before Russia's larger but
slower army was ready. So once Russia mobilised, Germany declared war on Russia and France within days, and Britain
declared war on 4 August after Germany invaded Belgium and ignored its ultimatum.

**Franco-Russian Alliance (1894)** — After losing to Germany in 1871, France was isolated. In 1890 Germany let its
secret treaty with Russia lapse, leaving Russia without a partner too. Despite having opposite political systems, a
republic and an autocracy, the two formalised an alliance in agreements from 1891 to 1894, in which each promised
military aid if Germany attacked the other. French loans to Russia helped tie the alliance together. It meant Germany
now faced the prospect of a war on two fronts.

**Verdun (21 Feb - 18 Dec 1916)** — Germany attacked the fortress city of Verdun, which France would defend at
almost any cost. Falkenhayn later claimed his aim was to wear down the French army rather than capture the city.
Both sides poured in men and artillery for ten months. There were about 700,000 casualties (killed, wounded, missing or
captured), and the front ended close to where it began. The British and French offensive on the Somme in July was
launched partly to relieve the pressure on Verdun.
