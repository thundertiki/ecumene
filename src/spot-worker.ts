// Worker: reads the border files one after the other and posts who is at a spot in each.
import { fetchLayers } from './border-file';
import { type SpotFile, piecesAt } from './spot';

self.onmessage = async ({ data: { id, files, at } }: MessageEvent<{ id: number; files: (SpotFile & { url: string })[]; at: [number, number] }>) => {
  try {
    const found = [];
    for (const f of files) found.push(...piecesAt((await fetchLayers(f.url, f.tier)).borders, f, at));
    self.postMessage({ id, found });
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
