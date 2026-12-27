// Draws an open subject of Spreads on the graphics card: the land by how long ago it was reached, the bright front at its
// edge, and the dots. All dates are there at once and only the year changes, so every year has its own picture and a drag
// stays smooth. The front is not a set of shapes but a grid of years, read for every pixel.
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';
import type { MultiLineString, FeatureCollection } from 'geojson';
import { reducedMotion } from './dom';
import { type GL, Programs, setProjection, worldsOf } from './gl';
import { buildMesh, mercator } from './mesh';
import { type SpreadFile, frontYears } from './spreads';

/** The newest land first, one shade for each `band` of years. */
export const SHADES = ['#c3dc78', '#9dbf5f', '#7da251', '#668747', '#566f42', '#4a603f'];
const FRONT = '#f2ffcf';
/** How fast the picture catches up with the date (milliseconds): the ruler moves by centuries, the front glides. */
const GLIDE = 90;

const rgb = (hex: string) => [1, 3, 5].map((k) => (parseInt(hex.slice(k, k + 2), 16) / 255).toFixed(4)).join(', ');

/**
 * How long ago a point was reached, from the grid smoothed over 3 x 3 cells, so that the front bends and never has
 * corners. x: for the front, below 0 where it is still to come; more than SOON years off counts as SOON, or land never
 * reached would draw a front of its own. y: for the shade, from the cells already reached alone.
 */
const ARRIVAL = `
uniform highp sampler2D u_years;
uniform highp vec3 u_grid; // west, north, step
uniform highp float u_now;
const highp float PI = 3.14159265358979;
const highp float SOON = 500.0;
highp vec2 ago(highp vec2 merc) {
  highp float lat = degrees(atan(sinh(PI * (1.0 - 2.0 * merc.y))));
  highp vec2 at = vec2(merc.x * 360.0 - 180.0 - u_grid.x, u_grid.y - lat) / u_grid.z;
  ivec2 size = textureSize(u_years, 0);
  highp vec2 cell = floor(at + 0.5);
  highp vec2 f = at - cell;
  highp vec2 w0 = 0.5 * (0.5 - f) * (0.5 - f), w1 = 0.75 - f * f, w2 = 0.5 * (0.5 + f) * (0.5 + f);
  highp float front = 0.0, shade = 0.0, weight = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
    ivec2 c = ivec2(cell) + ivec2(i - 1, j - 1);
    c = ivec2((c.x + size.x) % size.x, clamp(c.y, 0, size.y - 1));
    highp float wx = i == 0 ? w0.x : i == 1 ? w1.x : w2.x;
    highp float wy = j == 0 ? w0.y : j == 1 ? w1.y : w2.y;
    highp float years = u_now - texelFetch(u_years, c, 0).r;
    front += wx * wy * clamp(years, -SOON, SOON);
    if (years >= 0.0) {
      shade += wx * wy * years;
      weight += wx * wy;
    }
  }
  return vec2(front, weight > 0.0 ? shade / weight : 0.0);
}`;

const LAND_VERTEX = `
in vec2 a_pos;
uniform float u_world;
out highp vec2 v_pos;
void main() {
  v_pos = a_pos;
  gl_Position = projectTile(a_pos + vec2(u_world, 0.0));
}`;
/** `u_front` 0: the shades of the land. 1: the line at its edge, with a glow, over the hills. */
const LAND_FRAGMENT = `precision highp float;
in highp vec2 v_pos;
uniform float u_front;
uniform float u_band;
uniform float u_ratio;
out vec4 colour;
${ARRIVAL}
const vec3 SHADES[${SHADES.length}] = vec3[](${SHADES.map((s) => `vec3(${rgb(s)})`).join(', ')});
void main() {
  highp vec2 since = ago(v_pos);
  if (u_front > 0.5) {
    float px = abs(since.x) / max(length(vec2(dFdx(since.x), dFdy(since.x))), 1e-4) / u_ratio;
    float a = max(1.0 - smoothstep(0.5, 1.4, px), 0.42 * pow(max(0.0, 1.0 - px / 7.0), 2.0));
    colour = vec4(${rgb(FRONT)}, 1.0) * a;
    return;
  }
  float slope = max(length(vec2(dFdx(since.y), dFdy(since.y))), 1e-4); // years a pixel
  if (since.x < 0.0) discard;
  float at = since.y / u_band;
  float k = floor(at);
  int last = SHADES.length() - 1;
  // Half a pixel of blending where two shades meet.
  float edge = clamp((at - k) * u_band / slope, 0.0, 1.0);
  vec3 older = SHADES[min(int(k), last)];
  vec3 newer = SHADES[clamp(int(k) - 1, 0, last)];
  colour = vec4(mix(newer, older, edge), 1.0);
}`;

/** Coasts: every piece a strip as wide as the line, whose ends know the year they were reached. */
const COAST_VERTEX = `
in vec2 a_pos;
in vec2 a_other;
in float a_side;
uniform vec2 u_size; // of the screen
uniform float u_width;
uniform float u_world;
out highp vec2 v_pos;
out float v_side;
void main() {
  v_pos = a_pos;
  v_side = sign(a_side);
  gl_Position = projectTile(a_pos + vec2(u_world, 0.0));
  vec4 other = projectTile(a_other + vec2(u_world, 0.0));
  vec2 along = (other.xy / other.w - gl_Position.xy / gl_Position.w) * u_size;
  float len = length(along);
  if (len > 0.0) gl_Position.xy += vec2(-along.y, along.x) / len * (abs(a_side) > 1.5 ? -v_side : v_side) * u_width / u_size * gl_Position.w;
}`;
const COAST_FRAGMENT = `precision highp float;
in highp vec2 v_pos;
in float v_side;
out vec4 colour;
${ARRIVAL}
void main() {
  if (ago(v_pos).x < 0.0) discard;
  colour = vec4(${rgb(FRONT)}, 1.0) * 0.8 * (1.0 - smoothstep(0.45, 1.0, abs(v_side)));
}`;

const DOT_VERTEX = `
in vec2 a_pos;
in float a_year;
uniform float u_world;
uniform float u_now;
uniform float u_fresh;
uniform float u_ratio;
uniform vec2 u_radius; // earlier, new
out float v_new;
out float v_radius;
void main() {
  float age = u_now - a_year;
  v_new = 1.0 - smoothstep(0.86, 1.0, age / u_fresh);
  v_radius = mix(u_radius.x, u_radius.y, v_new);
  gl_Position = projectTile(a_pos + vec2(u_world, 0.0));
  gl_PointSize = 2.0 * (v_radius + 1.5) * u_ratio;
}`;
const DOT_FRAGMENT = `precision highp float;
in float v_new;
in float v_radius;
uniform float u_ratio;
out vec4 colour;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0 * (v_radius + 1.5);
  float soft = 0.7 / u_ratio;
  float inside = 1.0 - smoothstep(v_radius - soft, v_radius + soft, r);
  float a = 1.0 - smoothstep(v_radius + 1.2 - soft, v_radius + 1.2 + soft, r);
  vec3 dot = mix(vec3(${rgb('#dfeab8')}), vec3(1.0), v_new);
  colour = vec4(mix(vec3(0.043, 0.063, 0.094), dot, inside), 1.0) * a * 0.96;
}`;

interface Buffers { land: WebGLBuffer; index: WebGLBuffer; coast: WebGLBuffer; dots: WebGLBuffer; years: WebGLTexture | null }

/** Present-day land and its coasts, for every subject with a front. */
export interface LandMesh { points: Float32Array<ArrayBuffer>; triangles: Uint32Array<ArrayBuffer>; coast: Float32Array<ArrayBuffer>; pieces: number }

export function landMesh(land: FeatureCollection, coasts: MultiLineString): LandMesh {
  const { points, triangles } = buildMesh(land);
  const out: number[] = [];
  for (const line of coasts.coordinates) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9) continue; // the seam of the map, not a coast
      const [p, q] = [mercator(a), mercator(b)];
      // Two triangles. The side is 1 or -1, doubled at the far end, from where the line runs the other way.
      for (const [from, to, side] of [[p, q, 1], [p, q, -1], [q, p, 2], [p, q, -1], [q, p, -2], [q, p, 2]] as const) out.push(...from, ...to, side);
    }
  }
  return { points, triangles, coast: new Float32Array(out), pieces: out.length / 5 };
}

export class SpreadLayer {
  /** Under the hills, over them, and over the borders. */
  readonly fill = this.layer('spread-fill', (gl, args) => this.drawLand(gl, args, 0));
  readonly front = this.layer('spread-front', (gl, args) => {
    this.drawLand(gl, args, 1);
    this.drawCoast(gl, args);
  });
  readonly dots = this.layer('spread-dots', (gl, args) => this.drawDots(gl, args));

  private file: SpreadFile | null = null;
  private land: LandMesh | null = null;
  private points = new Float32Array(0);
  private years: Float32Array | null = null;
  private at = 0; // the year asked for
  private now = 0; // the year drawn, on its way there
  private last = 0; // when it was drawn
  private buffers: Buffers | null = null;
  private array: WebGLVertexArrayObject | null = null;
  private landPrograms = new Programs('spread land', LAND_VERTEX, LAND_FRAGMENT);
  private coastPrograms = new Programs('spread coast', COAST_VERTEX, COAST_FRAGMENT);
  private dotPrograms = new Programs('spread dots', DOT_VERTEX, DOT_FRAGMENT);

  constructor(private map: MLMap) {}

  /** Null: nothing to draw. `land` is needed for a subject with a front. */
  open(file: SpreadFile | null, land: LandMesh | null, year = 0) {
    this.drop();
    this.file = file;
    this.land = land;
    this.years = file?.front ? Float32Array.from(frontYears(file.front)) : null;
    this.points = new Float32Array((file?.places ?? []).flatMap((p) => [...mercator([p[1], p[2]]), p[3]]));
    this.at = this.now = year;
    this.map.triggerRepaint();
  }

  /** Go to a year: in one frame when it is far or motion is unwanted, gliding otherwise. */
  show(year: number) {
    if (year === this.at) return;
    this.at = year;
    if (reducedMotion.matches) this.now = year;
    this.last = performance.now();
    this.map.triggerRepaint();
  }

  /** The graphics card lost everything. */
  lost() {
    this.buffers = null;
    this.array = null;
    for (const p of [this.landPrograms, this.coastPrograms, this.dotPrograms]) p.clear();
  }

  private drop() {
    const gl = this.gl;
    if (gl && this.buffers) {
      const { years, ...rest } = this.buffers;
      for (const b of Object.values(rest)) gl.deleteBuffer(b);
      gl.deleteTexture(years);
    }
    this.buffers = null;
  }
  private gl: GL | null = null;

  private glide() {
    if (this.now === this.at) return;
    const t = performance.now();
    this.now += (this.at - this.now) * (1 - Math.exp(-Math.max(1, t - this.last) / GLIDE));
    this.last = t;
    if (Math.abs(this.at - this.now) < 0.5) this.now = this.at;
    else this.map.triggerRepaint();
  }

  private layer(id: string, draw: (gl: GL, args: CustomRenderMethodInput) => void): CustomLayerInterface {
    return {
      id, type: 'custom', renderingMode: '2d',
      render: (context, args) => {
        if (!this.file) return;
        const gl = (this.gl = context as GL);
        if (id === 'spread-fill') this.glide(); // once a frame: the first of the three
        this.buffers ??= this.upload(gl);
        gl.bindVertexArray((this.array ??= gl.createVertexArray()));
        gl.disable(gl.STENCIL_TEST);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        draw(gl, args);
        for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i);
        gl.bindVertexArray(null);
      },
    };
  }

  private upload(gl: GL): Buffers {
    const buffer = (data: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>, kind: number = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer()!;
      gl.bindVertexArray(null);
      gl.bindBuffer(kind, b);
      gl.bufferData(kind, data, gl.STATIC_DRAW);
      return b;
    };
    const { land, file } = this;
    let years: WebGLTexture | null = null;
    if (this.years && file?.front) {
      years = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, years);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      // MapLibre leaves its own ways of reading pictures on.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, file.front.width, file.front.height, 0, gl.RED, gl.FLOAT, this.years);
    }
    return {
      land: buffer(land?.points ?? new Float32Array(0)), index: buffer(land?.triangles ?? new Uint32Array(0), gl.ELEMENT_ARRAY_BUFFER),
      coast: buffer(land?.coast ?? new Float32Array(0)), dots: buffer(this.points), years,
    };
  }

  /** A program made ready: projection, the year and the grid. Returns how to set the rest. */
  private use(gl: GL, args: CustomRenderMethodInput, programs: Programs) {
    const program = programs.get(gl, args);
    gl.useProgram(program);
    setProjection(gl, program, args);
    const u = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(u('u_now'), this.now);
    gl.uniform1f(u('u_ratio'), this.map.getPixelRatio());
    const front = this.file!.front;
    if (front && u('u_years')) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.buffers!.years);
      gl.uniform1i(u('u_years'), 0);
      gl.uniform3f(u('u_grid'), front.west, front.north, front.step);
    }
    const attribute = (name: string, buffer: WebGLBuffer, size: number, stride: number, offset: number) => {
      const at = gl.getAttribLocation(program, name);
      if (at < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
    };
    const draw = (go: () => void) => {
      for (const world of worldsOf(this.map, args)) {
        gl.uniform1f(u('u_world'), world);
        go();
      }
    };
    return { u, attribute, draw };
  }

  private drawLand(gl: GL, args: CustomRenderMethodInput, front: 0 | 1) {
    if (!this.years || !this.land) return;
    const { u, attribute, draw } = this.use(gl, args, this.landPrograms);
    attribute('a_pos', this.buffers!.land, 2, 2, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers!.index);
    gl.uniform1f(u('u_front'), front);
    gl.uniform1f(u('u_band'), this.file!.front!.band);
    draw(() => gl.drawElements(gl.TRIANGLES, this.land!.triangles.length, gl.UNSIGNED_INT, 0));
  }

  private drawCoast(gl: GL, args: CustomRenderMethodInput) {
    if (!this.years || !this.land) return;
    const { u, attribute, draw } = this.use(gl, args, this.coastPrograms);
    attribute('a_pos', this.buffers!.coast, 2, 5, 0);
    attribute('a_other', this.buffers!.coast, 2, 5, 2);
    attribute('a_side', this.buffers!.coast, 1, 5, 4);
    gl.uniform2f(u('u_size'), gl.drawingBufferWidth, gl.drawingBufferHeight);
    const width = Math.min(1.5, 0.75 + this.map.getZoom() * 0.15); // half of it lies in the sea
    gl.uniform1f(u('u_width'), 2 * width * this.map.getPixelRatio());
    draw(() => gl.drawArrays(gl.TRIANGLES, 0, this.land!.pieces));
  }

  private drawDots(gl: GL, args: CustomRenderMethodInput) {
    const { places, fresh } = this.file!;
    let n = 0;
    while (n < places.length && places[n][3] <= this.now) n++; // in order of year: the newest lie on top
    if (!n) return;
    const { u, attribute, draw } = this.use(gl, args, this.dotPrograms);
    attribute('a_pos', this.buffers!.dots, 2, 3, 0);
    attribute('a_year', this.buffers!.dots, 1, 3, 2);
    gl.uniform1f(u('u_fresh'), fresh);
    gl.uniform2f(u('u_radius'), ...dotRadius(this.map.getZoom()));
    draw(() => gl.drawArrays(gl.POINTS, 0, n));
  }
}

/** Of a dot reached long ago and of a new one, in pixels. */
export function dotRadius(zoom: number): [earlier: number, fresh: number] {
  const far = Math.max(0, Math.min(1, (zoom - 1.5) / 4));
  return [1.5 + far * 2, 3 + far * 2.6];
}
