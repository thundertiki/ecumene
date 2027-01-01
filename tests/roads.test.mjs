// Roman roads: the file is in degrees and where the roads were (its source is in another projection), and credited.
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { ABOUT } from '../src/about';

const read = (f) => readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf-8');

it('Roman roads pass the towns they led to, and name their source', () => {
  const topo = JSON.parse(read('roads.json'));
  const points = feature(topo, topo.objects.roads).features.filter((f) => f.properties.m).flatMap((f) => f.geometry.coordinates.flat());
  // Rome, London, Lyon, Ephesus
  for (const [x, y] of [[12.49, 41.89], [-0.09, 51.51], [4.82, 45.76], [27.34, 37.94]]) {
    expect(Math.min(...points.map(([a, b]) => Math.hypot((a - x) * Math.cos((y * Math.PI) / 180), b - y))), `${x},${y}`).toBeLessThan(0.05);
  }
  for (const text of [ABOUT, read('LICENSES.md')]) expect(text).toContain('10.5281/zenodo.17122148');
});
