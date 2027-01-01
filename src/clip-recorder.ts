// Makes the pictures of a clip one by one and encodes them as a video on the device (WebCodecs; the file by Mediabunny).
// Not a recording of the screen: a slow phone takes longer, and the video is as smooth. The map's clock stands still
// between pictures, so that names fade in the video's time.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, WebMOutputFormat, getFirstEncodableVideoCodec } from 'mediabunny';
import { type Map as MLMap, restoreNow, setNow } from 'maplibre-gl';
import { FPS } from './clip';
import type { HDate } from './dates';

export interface Recording {
  map: MLMap;
  /** Of the video, in pixels. */
  size: [number, number];
  dates: HDate[];
  /** The same text: the same borders. */
  key(h: HDate): string;
  /** Put the borders of a date on the map. */
  show(h: HDate): Promise<unknown>;
  label(h: HDate): string;
  credit: string[];
  progress(done: number): void;
  /** Stops the work; `record` then gives null. */
  signal: AbortSignal;
}

/** Milliseconds (usually 300): with borders changing many times a second, names would never finish fading in. */
const FADE = 100;
/** Pictures for which the map is drawn again after a change, until new names have faded in. */
const SETTLE = Math.ceil((2 * FADE * FPS) / 1000) + 2;

/** The next picture of the map, copied in the moment it is drawn: after that the browser may throw it away. */
function copyFrame(map: MLMap, to: CanvasRenderingContext2D): Promise<void> {
  return new Promise((done) => {
    map.once('render', () => {
      const { width, height } = to.canvas;
      to.clearRect(0, 0, width, height);
      to.drawImage(map.getCanvas(), 0, 0, width, height);
      done();
    });
    map.triggerRepaint();
  });
}

const canvas = ([width, height]: [number, number]) => Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;

export async function record(r: Recording): Promise<Blob | null> {
  const [width, height] = r.size;
  const quality = new Quality('high');
  const codec = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1', 'vp8'], { width, height, quality });
  if (!codec) throw new Error('no video encoder for this size');
  const picture = canvas(r.size);
  const globe = canvas(r.size);
  const sky = picture.createRadialGradient(width / 2, height * 0.42, 0, width / 2, height * 0.42, Math.max(width, height) * 0.7);
  for (const [at, colour] of [[0, '#13253b'], [0.5, '#091220'], [1, '#080d15']] as const) sky.addColorStop(at, colour);

  const output = new Output({ format: codec === 'vp8' ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new CanvasSource(picture.canvas, { codec, quality });
  output.addVideoTrack(video, { frameRate: FPS });
  await output.start();
  const map = r.map as unknown as { _fadeDuration: number }; // only settable when a map is made
  const fade = map._fadeDuration;
  map._fadeDuration = FADE;
  try {
    let shown: string | undefined;
    let fresh = SETTLE;
    const start = performance.now();
    for (const [i, h] of r.dates.entries()) {
      if (r.signal.aborted) break;
      setNow(start + (i * 1000) / FPS);
      const key = r.key(h);
      if (key !== shown) {
        await r.show(h);
        shown = key;
        fresh = SETTLE;
      }
      if (fresh-- > 0) await copyFrame(r.map, globe);
      picture.fillStyle = sky;
      picture.fillRect(0, 0, width, height);
      picture.drawImage(globe.canvas, 0, 0);
      write(picture, r.label(h), r.credit);
      await video.add(i / FPS, 1 / FPS);
      r.progress((i + 1) / r.dates.length);
    }
    if (r.signal.aborted) {
      await output.cancel();
      return null;
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    map._fadeDuration = fade;
    restoreNow();
  }
  return new Blob([(output.target as BufferTarget).buffer!], { type: codec === 'vp8' ? 'video/webm' : 'video/mp4' });
}

/** The date, large, at the top; the name of the app and the credit at the foot. */
function write(c: CanvasRenderingContext2D, date: string, credit: string[]) {
  const { width, height } = c.canvas;
  const u = Math.min(width, height) / 1080;
  const shade = (from: number, to: number) => {
    const g = c.createLinearGradient(0, from, 0, to);
    g.addColorStop(0, 'rgba(8, 13, 21, 0.85)');
    g.addColorStop(1, 'rgba(8, 13, 21, 0)');
    c.fillStyle = g;
    c.fillRect(0, Math.min(from, to), width, Math.abs(to - from));
  };
  const top = height > width ? 150 * u : 40 * u; // upright players lay their buttons over the edges
  shade(0, top + 190 * u);
  const foot = height > width ? 150 * u : 36 * u;
  shade(height, height - foot - 190 * u);
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.fillStyle = '#ede7db';
  c.font = `600 ${120 * u}px Newsreader, Georgia, serif`;
  c.fillText(date, width / 2, top);
  c.textBaseline = 'alphabetic';
  let y = height - foot;
  c.font = `400 ${23 * u}px 'DM Sans', sans-serif`;
  c.fillStyle = 'rgba(237, 231, 219, 0.8)';
  for (const line of [...credit].reverse()) {
    c.fillText(line, width / 2, y, width - 40 * u);
    y -= 32 * u;
  }
  c.font = `600 ${34 * u}px Newsreader, Georgia, serif`;
  c.fillStyle = '#e0ae52';
  c.fillText('Ecumene · thundertiki.github.io/ecumene', width / 2, y - 8 * u);
}
