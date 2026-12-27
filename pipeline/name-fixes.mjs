// Dated names for the states the snapshots name wrongly or late (build.mjs takes 1886+ names from maps of 1880, 1900,
// 1914, 1920..., so 1918 said "USSR" and 1920 "Yugoslavia"). Rewrites the names in borders/b/cshapes.json in place; run
// after build.mjs and before search.mjs. Running it twice changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';

/** CShapes code -> [first day, name]; the last name runs to `until` (default: to the end of the last feature). */
const FIXES = {
  255: { until: '1945-05-07', names: [['1886-01-01', 'German Empire'], ['1918-11-09', 'Germany']] },
  300: { names: [['1886-01-01', 'Austria-Hungary']] },
  325: { until: '1919-09-09', names: [['1886-01-01', 'Italy']] },
  345: { until: '1991-11-19', names: [['1918-12-01', 'Kingdom of Serbs, Croats and Slovenes'], ['1929-10-03', 'Yugoslavia']] },
  365: { until: '1991-12-20', names: [['1886-01-01', 'Russian Empire'], ['1917-09-14', 'Russian Republic'], ['1917-11-07', 'Soviet Russia'], ['1922-12-30', 'USSR']] },
  640: { until: '2019-12-31', names: [['1886-01-01', 'Ottoman Empire'], ['1922-11-01', 'Turkey']] },
  710: { until: '1945-08-14', names: [['1886-01-01', 'Qing dynasty'], ['1912-02-12', 'Republic of China']] },
  200: { until: '2019-12-31', names: [['1886-01-01', 'United Kingdom of Great Britain and Ireland'], ['1921-12-06', 'United Kingdom']] },
  // Where CShapes has today's name in brackets and the snapshots give a wrong one too.
  490: { since: '1891-06-11', names: [['1886-01-01', 'Congo Free State'], ['1908-11-15', 'Belgian Congo'], ['1960-06-30', 'Republic of the Congo'], ['1964-08-01', 'Democratic Republic of the Congo'], ['1971-10-27', 'Zaire'], ['1997-05-17', 'Democratic Republic of the Congo']] },
  510: { names: [['1886-01-01', 'German East Africa'], ['1920-01-10', 'Tanganyika'], ['1964-04-26', 'Tanzania']] },
  515: { until: '1962-06-30', names: [['1886-01-01', 'Ruanda-Urundi']] },
  521: { until: '1960-06-30', names: [['1886-01-01', 'British Somaliland']] },
  552: { names: [['1886-01-01', 'Matabeleland'], ['1895-05-01', 'Rhodesia'], ['1898-10-20', 'Southern Rhodesia'], ['1964-10-24', 'Rhodesia'], ['1979-06-01', 'Zimbabwe Rhodesia'], ['1980-04-18', 'Zimbabwe']] },
  665: { until: '1948-05-13', names: [['1886-01-01', 'Mandatory Palestine']] },
  681: { until: '1962-04-03', names: [['1886-01-01', 'Aden Protectorate']] },
  823: { until: '1963-09-15', names: [['1886-01-01', 'North Borneo']] },
  851: { until: '1969-09-16', names: [['1886-01-01', 'Dutch New Guinea'], ['1963-05-01', 'West Irian']] },
};

/** The other names with brackets (or cut short), as the map words them -> the name used then. */
const PLAIN = {
  'Algeria (FR)': 'Algeria', 'Algeria (France)': 'Algeria', 'Angola (Portugal)': 'Angola', 'Eritrea (Italy)': 'Eritrea',
  'Gold Coast (GB)': 'Gold Coast', 'Guinea-Bissau (Portugal)': 'Portuguese Guinea', 'Jamaica (UK)': 'Jamaica',
  'Libya (IT)': 'Libya', 'Madagascar (France)': 'Madagascar', 'Madagascar (Malagasy)': 'Madagascar',
  'Martinique (France)': 'Martinique', 'Mesopotamia (GB)': 'Mesopotamia', 'Morocco (France)': 'Morocco',
  'Mozambique (Portugal)': 'Mozambique', 'Senegal (FR)': 'Senegal', 'Congo (France)': 'Middle Congo',
  'Swaziland (Eswatini)': 'Swaziland', 'Syria (France)': 'Syria', 'Yemen (Arab Republic of Yemen)': 'Yemen',
  'Vietnam (Annam/Cochin China/Tonkin)': 'Annam', 'New South Wales (UK)': 'New South Wales',
  'Northern Territory (UK)': 'Northern Territory', 'Queensland (UK)': 'Queensland', 'Victoria (UK)': 'Victoria',
  'Western Australia (UK)': 'Western Australia', 'Yemen (UK)': 'Aden Protectorate', 'Kashmir (North, Azad)': 'Azad Kashmir',
  'New Guinea (German New Guinea) (Kaiser Wilhelmsland)': 'Papua New Guinea',
};

/** `country_name` is today's state, on the card as "Modern state". */
const MODERN = {
  'Germany (Prussia)': 'Germany', 'Italy/Sardinia': 'Italy', 'Macedonia (FYROM/North Macedonia)': 'North Macedonia',
  'Russia (Soviet Union)': 'Russia', 'Belarus (Byelorussia)': 'Belarus', 'Burkina Faso (Upper Volta)': 'Burkina Faso',
  'Congo, Democratic Republic of (Zaire)': 'Democratic Republic of the Congo', 'Tanzania (Tanganyika)': 'Tanzania',
  'Tanzania, United Republic of': 'Tanzania', 'British Somaliland (Somaliland Republic)': 'Somaliland',
  'Zimbabwe (Rhodesia)': 'Zimbabwe', 'Swaziland (Eswatini)': 'Eswatini', 'Madagascar (Malagasy)': 'Madagascar',
  'Iran (Persia)': 'Iran', 'Turkey (Ottoman Empire)': 'Turkey', 'Yemen (Arab Republic of Yemen)': 'Yemen',
  'Myanmar (Burma)': 'Myanmar', 'Sri Lanka (Ceylon)': 'Sri Lanka', 'Cambodia (Kampuchea)': 'Cambodia',
  'Vietnam (Annam/Cochin China/Tonkin)': 'Vietnam', 'Sabah (North Borneo)': 'Sabah',
  'West Irian (Dutch New Guinea)': 'Western New Guinea', 'Kashmir (North, Azad)': 'Azad Kashmir',
  'New Guinea (German New Guinea) (Kaiser Wilhelmsland)': 'Papua New Guinea',
};

const FILE = 'public/data/borders/b/cshapes.json';
const topo = JSON.parse(readFileSync(FILE, 'utf8'));
let changed = 0;
for (const layer of ['borders', 'labels']) {
  // Labels carry no code: they follow the border feature with the same fid.
  const code = new Map(topo.objects.borders.geometries.map((g) => [g.properties.fid, g.properties.gwcode]));
  for (const { properties: p } of topo.objects[layer].geometries) {
    const fix = FIXES[code.get(p.fid)];
    if (!fix || (fix.until && p.start > fix.until) || (fix.since && p.start < fix.since)) continue;
    const list = fix.names.filter(([from], i) => from <= p.end && (fix.names[i + 1]?.[0] ?? '9999') > p.start);
    const was = JSON.stringify(p);
    for (let k = 1; k < 6; k++) { delete p[`f${k}`]; delete p[`n${k}`]; }
    list.forEach(([from, name], k) => {
      p[`n${k}`] = name;
      if (k) p[`f${k}`] = from;
    });
    if (JSON.stringify(p) !== was) changed++;
  }
}
for (const layer of ['borders', 'labels']) {
  for (const { properties: p } of topo.objects[layer].geometries) {
    const was = JSON.stringify(p);
    if (p.country_name) p.country_name = MODERN[p.country_name] ?? p.country_name;
    // A name that is now the same as the one before it is no change of name.
    const list = [];
    for (let k = 0; k < 6; k++) {
      if (!p[`n${k}`]) continue;
      const name = PLAIN[p[`n${k}`]] ?? p[`n${k}`];
      if (list.at(-1)?.[1] !== name) list.push([p[`f${k}`], name]);
      delete p[`n${k}`];
      delete p[`f${k}`];
    }
    list.forEach(([from, name], k) => {
      p[`n${k}`] = name;
      if (k) p[`f${k}`] = from;
    });
    // Compared by value: only the order of the keys may have changed.
    if (JSON.stringify(p, Object.keys(p).sort()) !== JSON.stringify(JSON.parse(was), Object.keys(p).sort())) changed++;
  }
}
writeFileSync(FILE, JSON.stringify(topo));
console.log(`${changed} features renamed`);
