// Draws the borders while the date moves (dragging, playing, stepping): MapLibre builds its shapes again for every date
// (about 80 ms on a fast computer, several times that on a phone), this only picks other shapes that are already on the
// graphics card (one frame). At rest MapLibre's own layers take over: they are sharper and answer taps.
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import type { Tier } from './borders';
import { type Mesh, choose } from './mesh';
import MeshWorker from './mesh-worker?worker&inline';

type GL = WebGL2RenderingContext;

/** A border file ready for quick dates. */
export interface Ready { mesh: Mesh; labels: FeatureCollection }

/** Border files prepared by the worker, kept for good: all of history is about 80 MB. */
export class Meshes {
  private worker: Worker | null = null;
  private files = new Map<string, { promise: Promise<Ready | null>; done: (r: Ready | null) => void; ready?: Ready }>();

  ready(url: string): Ready | undefined {
    return this.files.get(url)?.ready;
  }

  /** Null when the file cannot be loaded, or workers are not allowed here. */
  load(url: string, tier: Tier): Promise<Ready | null> {
    const known = this.files.get(url);
    if (known) return known.promise;
    let done!: (r: Ready | null) => void;
    const promise = new Promise<Ready | null>((res) => (done = res));
    this.files.set(url, { promise, done });
    try {
      this.start().postMessage({ url, tier });
    } catch (e) {
      this.settle(url, null, e);
    }
    return promise;
  }

  /** After the graphics card lost everything: the points are only kept there. */
  clear() {
    for (const [url, f] of this.files) if (f.ready) this.files.delete(url);
  }

  private start(): Worker {
    if (this.worker) return this.worker;
    this.worker = new MeshWorker();
    this.worker.onmessage = ({ data }) => this.settle(data.url, data.error ? null : data, data.error);
    this.worker.onerror = (e) => {
      for (const [url, f] of [...this.files]) if (!f.ready) this.settle(url, null, e.message);
    };
    return this.worker;
  }

  private settle(url: string, ready: Ready | null, error?: unknown) {
    const f = this.files.get(url);
    if (!f) return;
    if (ready) f.ready = ready;
    else {
      console.warn('quick borders', url, error);
      this.files.delete(url); // the next date in this file tries again
    }
    f.done(ready);
  }
}

const VERTEX = `
in vec2 a_pos;
in vec4 a_colour;
uniform vec2 u_shift; // of the screen, for lines thicker than a pixel
uniform float u_world; // whole worlds to the side, on the flat map
out vec4 v_colour;
void main() {
  v_colour = a_colour;
  gl_Position = projectTile(a_pos + vec2(u_world, 0.0));
  gl_Position.xy += u_shift * gl_Position.w;
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 v_colour;
uniform vec4 u_line; // colour of the lines; transparent: a shape's own
out vec4 colour;
void main() {
  vec4 c = u_line.a > 0.0 ? u_line : v_colour;
  colour = vec4(c.rgb * c.a, c.a);
}`;

const LINE = [0x0d / 255, 0x14 / 255, 0x1e / 255];
/** Where a line is drawn again, one pixel aside, to make it two pixels wide. */
const SHIFTS = [[0, 0], [1, 0], [0, 1]];

interface OnCard { points: WebGLBuffer; colours: WebGLBuffer }

export class Sweep {
  /** Fills and lines are separate layers: hills, lakes and rivers lie between them. */
  readonly fills: CustomLayerInterface = this.layer('sweep-fills', (gl, at) => {
    this.pass(gl, at, [0, 0, 0, 0], this.fillCount, 0, [0, 0], gl.TRIANGLES);
  });
  readonly lines: CustomLayerInterface = this.layer('sweep-lines', (gl, at) => {
    const width = Math.min(2.2, 0.5 + Math.max(0, this.map.getZoom() - 1) * 0.2) * this.map.getPixelRatio();
    const shifts = width < 1.4 ? SHIFTS.slice(0, 1) : SHIFTS;
    // Drawn over itself, a see-through line gets darker: each time a little less then.
    const opacity = (o: number) => (shifts.length > 1 ? 1 - Math.sqrt(1 - o) : o);
    for (const [x, y] of shifts) {
      const shift: [number, number] = [(2 * x) / gl.drawingBufferWidth, (2 * y) / gl.drawingBufferHeight];
      this.pass(gl, at, [...LINE, opacity(0.35)], this.peoplesCount, 0, shift, gl.LINES);
      this.pass(gl, at, [...LINE, opacity(0.85)], this.statesCount, this.peoplesCount, shift, gl.LINES);
    }
  });

  /** The border file and date on show; null while MapLibre draws the borders. */
  private shown: { mesh: Mesh; now: number } | null = null;
  private chosen: { fills: Uint32Array; lines: Uint32Array } = { fills: new Uint32Array(0), lines: new Uint32Array(0) };
  private fillCount = 0;
  private peoplesCount = 0;
  private statesCount = 0;
  private stale = { fills: false, lines: false }; // chosen, but not on the card yet
  private index: { fills?: WebGLBuffer; lines?: WebGLBuffer } = {};
  private meshes = new Map<Mesh, OnCard>();
  private programs = new Map<string, WebGLProgram>();
  private array: WebGLVertexArrayObject | null = null;

  constructor(private map: MLMap) {}

  get on(): boolean {
    return this.shown !== null;
  }

  show(mesh: Mesh, now: number) {
    if (this.shown?.mesh !== mesh || this.shown.now !== now) {
      if (this.chosen.fills.length < mesh.triangles.length) this.chosen.fills = new Uint32Array(mesh.triangles.length);
      if (this.chosen.lines.length < mesh.lines.length) this.chosen.lines = new Uint32Array(mesh.lines.length);
      const { fills, lines } = this.chosen;
      this.fillCount = choose(mesh, now, mesh.triangles, mesh.trianglesAt, fills);
      this.peoplesCount = choose(mesh, now, mesh.lines, mesh.linesAt, lines, 0, mesh.states);
      this.statesCount = choose(mesh, now, mesh.lines, mesh.linesAt, lines.subarray(this.peoplesCount), mesh.states);
      this.stale = { fills: true, lines: true };
      this.shown = { mesh, now };
    }
    this.map.triggerRepaint();
  }

  hide() {
    this.shown = null;
    this.map.triggerRepaint();
  }

  /** The graphics card lost everything. */
  lost() {
    this.shown = null;
    this.index = {};
    this.meshes.clear();
    this.programs.clear();
    this.array = null;
  }

  private layer(id: 'sweep-fills' | 'sweep-lines', draw: (gl: GL, args: CustomRenderMethodInput) => void): CustomLayerInterface {
    return {
      id, type: 'custom', renderingMode: '2d',
      render: (context, args) => {
        if (!this.shown) return;
        const gl = context as GL;
        const kind = id === 'sweep-fills' ? 'fills' : 'lines';
        const program = this.program(gl, args);
        gl.useProgram(program);
        gl.bindVertexArray((this.array ??= gl.createVertexArray()));
        const { points, colours } = this.upload(gl, this.shown.mesh);
        for (const [name, buffer, size, type, normal] of [['a_pos', points, 2, gl.FLOAT, false], ['a_colour', colours, 4, gl.UNSIGNED_BYTE, true]] as const) {
          const at = gl.getAttribLocation(program, name);
          if (at < 0) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.enableVertexAttribArray(at);
          gl.vertexAttribPointer(at, size, type, normal, 0, 0);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, (this.index[kind] ??= gl.createBuffer()!));
        if (this.stale[kind]) {
          const count = kind === 'fills' ? this.fillCount : this.peoplesCount + this.statesCount;
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.chosen[kind].subarray(0, count), gl.DYNAMIC_DRAW);
          this.stale[kind] = false;
        }
        // The depth test stays as MapLibre set it: lakes are drawn first and must not be painted over.
        gl.disable(gl.STENCIL_TEST);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        draw(gl, args);
        gl.bindVertexArray(null);
      },
    };
  }

  private pass(gl: GL, args: CustomRenderMethodInput, line: number[], count: number, first: number, shift: [number, number], mode: number) {
    if (!count) return;
    const u = (name: string) => gl.getUniformLocation(this.program(gl, args), name);
    const d = args.defaultProjectionData;
    gl.uniformMatrix4fv(u('u_projection_matrix'), false, d.mainMatrix as Float32List);
    gl.uniformMatrix4fv(u('u_projection_fallback_matrix'), false, d.fallbackMatrix as Float32List);
    gl.uniform4f(u('u_projection_tile_mercator_coords'), ...d.tileMercatorCoords);
    gl.uniform4f(u('u_projection_clipping_plane'), ...d.clippingPlane);
    gl.uniform1f(u('u_projection_transition'), d.projectionTransition);
    gl.uniform4f(u('u_line'), line[0], line[1], line[2], line[3]);
    gl.uniform2f(u('u_shift'), ...shift);
    // Zoomed in, the globe is a flat map: beside its edge the other side of the world goes on.
    const worlds = d.projectionTransition > 0 ? [0] : [0, this.map.getCenter().lng > 0 ? 1 : -1];
    for (const world of worlds) {
      gl.uniform1f(u('u_world'), world);
      gl.drawElements(mode, count, gl.UNSIGNED_INT, first * 4);
    }
  }

  private upload(gl: GL, mesh: Mesh): OnCard {
    let on = this.meshes.get(mesh);
    if (!on) {
      const buffer = (data: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) => {
        const b = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return b;
      };
      on = { points: buffer(mesh.points), colours: buffer(mesh.colours) };
      this.meshes.set(mesh, on);
      mesh.points = new Float32Array(0); // on the card now
      mesh.colours = new Uint8Array(0);
    }
    return on;
  }

  /** MapLibre's own projection code goes in front, which differs between the globe and the flat map. */
  private program(gl: GL, { shaderData }: CustomRenderMethodInput): WebGLProgram {
    let program = this.programs.get(shaderData.variantName);
    if (!program) {
      program = gl.createProgram()!;
      for (const [type, source] of [
        [gl.VERTEX_SHADER, `#version 300 es\n${shaderData.vertexShaderPrelude}\n${shaderData.define}\n${VERTEX}`],
        [gl.FRAGMENT_SHADER, FRAGMENT],
      ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) console.error('sweep', gl.getProgramInfoLog(program));
      this.programs.set(shaderData.variantName, program);
    }
    return program;
  }
}
