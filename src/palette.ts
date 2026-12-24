// Fill colours for polities: twelve muted inks that sit together on the dark sea. A polity prefers the same ink on
// every map, and gives it up only to a larger neighbour, so countries that touch never share a colour.
import { neighbors } from 'topojson-client';
import type { GeometryObject, Topology } from 'topojson-specification';

export const INKS = [
  '#a35a55', '#ab8850', '#6f8a58', '#4a8070', '#477a90', '#566a99',
  '#7f6089', '#9c667d', '#ab7049', '#868c4f', '#5f84a8', '#83765f',
];

/**
 * Inks for the powers that fill the map for centuries, by CShapes code (1886 on) and by name (before). Changing them
 * needs `npm run data:states`, which stores the inks before 1886 in the border files.
 */
const PREFERRED: [RegExp, number][] = [
  [/^(200|United Kingdom.*|Great Britain|British .*|England|Kingdom of (England|Great Britain)|Commonwealth of England)$/, 7],
  [/^(220|France|(First |Second )?French .*|(Bourbon )?Kingdom of France)$/, 10],
  [/^(365|Russia.*|USSR|Tsardom of (Muscovy|Russia)|Grand (Duchy|Principality) of Moscow)$/, 2],
  [/^(255|German.*|Prussia|Kingdom of Prussia|Brandenburg-Prussia)$/, 11],
  [/^(300|Austria.*|Habsburg Monarchy)$/, 1],
  [/^(640|Ottoman.*|Turkey)$/, 3],
  [/^(2|United States.*)$/, 5],
  [/^(740|Japan|(Empire of|Imperial) Japan|(Kamakura|Ashikaga|Tokugawa) Shogunate)$/, 0],
  [/^(710|China|Chinese.*|(Ming|Qing|Han|Tang|Song|Northern Song|Southern Song)( Dynasty| Empire)?|Manchu Empire)$/, 1],
  [/^(Roman Empire|Rome|Roman Republic|Eastern Roman Empire|Byzantine Empire|Western Roman Empire)$/, 0],
  [/^(Mongol Empire|Mongolia|Great Khanate|Yuan.*)$/, 4],
  [/^(230|Spain|Spanish.*|Crown of Castile|(Kingdom of|Habsburg) Spain|First Spanish Republic|Iberian Union)$/, 1],
  [/^(235|Portugal|Kingdom of Portugal|Portuguese.*)$/, 9],
];

export function hash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

const preferred = (key: string) => PREFERRED.find(([re]) => re.test(key));

/**
 * An ink per key, given which keys touch. Preferred powers choose first, then those with the most neighbours; each
 * takes its own ink if no neighbour has it, else the next free one.
 */
export function assignInks(keys: Iterable<string>, touching: Map<string, Set<string>>): Map<string, string> {
  const order = [...new Set(keys)].sort((a, b) =>
    Number(Boolean(preferred(b))) - Number(Boolean(preferred(a))) ||
    (touching.get(b)?.size ?? 0) - (touching.get(a)?.size ?? 0) || (a < b ? -1 : 1));
  const ink = new Map<string, number>();
  for (const k of order) {
    const start = preferred(k)?.[1] ?? hash(k) % INKS.length;
    const taken = new Set([...(touching.get(k) ?? [])].map((n) => ink.get(n)));
    let i = start;
    for (let step = 0; step < INKS.length && taken.has(i); step++) i = (start + (step + 1) * 5) % INKS.length;
    ink.set(k, i);
  }
  return new Map([...ink].map(([k, i]) => [k, INKS[i]]));
}

/** Which colour keys share a border. Features with start and end days count only when they existed together. */
export function touchingKeys(topo: Topology, keyOf: (p: Record<string, any>) => string): Map<string, Set<string>> {
  const geoms = (topo.objects.borders as unknown as { geometries: GeometryObject[] }).geometries;
  const near = neighbors(geoms as any);
  const out = new Map<string, Set<string>>();
  geoms.forEach((g, i) => {
    const p = (g.properties ?? {}) as Record<string, any>;
    const a = keyOf(p);
    for (const j of near[i]) {
      const q = (geoms[j].properties ?? {}) as Record<string, any>;
      const b = keyOf(q);
      if (a === b || (p.start != null && q.start != null && (p.start > q.end || q.start > p.end))) continue;
      if (!out.has(a)) out.set(a, new Set());
      out.get(a)!.add(b);
    }
  });
  return out;
}
