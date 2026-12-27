// Worker: border files to meshes, off the main thread (about a quarter second each on a computer).
import { fetchLayers } from './border-file';
import type { Tier } from './borders';
import { buildMesh } from './mesh';

self.onmessage = async ({ data: { url, tier } }: MessageEvent<{ url: string; tier: Tier }>) => {
  const post = self.postMessage as (message: unknown, transfer?: Transferable[]) => void;
  try {
    const { borders, labels } = await fetchLayers(url, tier);
    const mesh = buildMesh(borders);
    post({ url, mesh, labels }, Object.values(mesh).flatMap((v) => (ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : [])));
  } catch (e) {
    post({ url, error: String(e) });
  }
};
