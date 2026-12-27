// What the layers we draw ourselves share (sweep.ts, spread-layer.ts): programs with MapLibre's own projection code in
// front, and its values for a frame.
import type { CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';

export type GL = WebGL2RenderingContext;

/** MapLibre's projection code differs between the globe and the flat map: one program for each. */
export class Programs {
  private made = new Map<string, WebGLProgram>();

  constructor(private name: string, private vertex: string, private fragment: string) {}

  get(gl: GL, { shaderData }: CustomRenderMethodInput): WebGLProgram {
    let program = this.made.get(shaderData.variantName);
    if (!program) {
      program = gl.createProgram()!;
      for (const [type, source] of [
        [gl.VERTEX_SHADER, `#version 300 es\n${shaderData.vertexShaderPrelude}\n${shaderData.define}\n${this.vertex}`],
        [gl.FRAGMENT_SHADER, `#version 300 es\n${this.fragment}`],
      ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) console.error(this.name, gl.getProgramInfoLog(program));
      this.made.set(shaderData.variantName, program);
    }
    return program;
  }

  /** The graphics card lost everything. */
  clear() {
    this.made.clear();
  }
}

export function setProjection(gl: GL, program: WebGLProgram, args: CustomRenderMethodInput) {
  const u = (name: string) => gl.getUniformLocation(program, name);
  const d = args.defaultProjectionData;
  gl.uniformMatrix4fv(u('u_projection_matrix'), false, d.mainMatrix as Float32List);
  gl.uniformMatrix4fv(u('u_projection_fallback_matrix'), false, d.fallbackMatrix as Float32List);
  gl.uniform4f(u('u_projection_tile_mercator_coords'), ...d.tileMercatorCoords);
  gl.uniform4f(u('u_projection_clipping_plane'), ...d.clippingPlane);
  gl.uniform1f(u('u_projection_transition'), d.projectionTransition);
}

/** Zoomed in, the globe is a flat map: beside its edge the other side of the world goes on. */
export const worldsOf = (map: MLMap, args: CustomRenderMethodInput) =>
  args.defaultProjectionData.projectionTransition > 0 ? [0] : [0, map.getCenter().lng > 0 ? 1 : -1];
