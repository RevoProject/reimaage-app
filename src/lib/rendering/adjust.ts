/** Applies colour adjustments to a whole canvas, on the graphics card when speed matters more than the last bit. */
import type { Adjustments } from '../../types/editor';
import { applyAdjustments } from '../pixels';

/** Below this size the exact calculation is fast enough for live preview. */
const GPU_PIXELS = 2_000_000;
const LUT = 64;

const VERTEX = `#version 300 es
  out vec2 uv;
  void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    uv = vec2(p.x + 1.0, 1.0 - p.y) * 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

const FRAGMENT = `#version 300 es
  precision highp float;
  precision highp sampler3D;
  in vec2 uv;
  uniform sampler2D image;
  uniform sampler3D colors;
  uniform bool opaque;
  out vec4 result;
  void main() {
    vec4 c = texture(image, uv);
    vec3 at = (c.rgb * ${LUT - 1}.0 + 0.5) / ${LUT}.0;
    result = vec4(texture(colors, at).rgb, opaque ? step(0.001, c.a) : c.a);
  }`;

/**
 * Every adjustment turns one colour into another, whatever the neighbours are. All of them together fit in a
 * table of 64 x 64 x 64 colours that the graphics card interpolates, so the maths lives only in pixels.ts.
 */
class ColorTable {
  private readonly canvas = document.createElement('canvas');
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly image: WebGLTexture;
  private tableKey = '';
  /** The browser only imitates a graphics card, which is slower than calculating directly. */
  readonly software: boolean;

  constructor() {
    const gl = this.canvas.getContext('webgl2', { premultipliedAlpha: false, antialias: false, depth: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    this.program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) ?? 'Shader error');
    gl.useProgram(this.program);
    gl.uniform1i(gl.getUniformLocation(this.program, 'image'), 0);
    gl.uniform1i(gl.getUniformLocation(this.program, 'colors'), 1);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.activeTexture(gl.TEXTURE0);
    this.image = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  /** The result is valid until the next call. */
  run(source: HTMLCanvasElement, adj: Adjustments, opaque: boolean): HTMLCanvasElement | null {
    const { gl, canvas } = this;
    const { width, height } = source;
    if (gl.isContextLost() || Math.max(width, height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return null;
    const key = JSON.stringify(adj);
    if (key !== this.tableKey) {
      const table = new Uint8ClampedArray(LUT ** 3 * 4);
      for (let i = 0; i < LUT ** 3; i++) {
        table[i * 4] = ((i % LUT) * 255) / (LUT - 1);
        table[i * 4 + 1] = ((Math.floor(i / LUT) % LUT) * 255) / (LUT - 1);
        table[i * 4 + 2] = (Math.floor(i / LUT / LUT) * 255) / (LUT - 1);
        table[i * 4 + 3] = 255;
      }
      applyAdjustments(table, adj);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, LUT, LUT, LUT, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(table.buffer));
      this.tableKey = key;
    }
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) return null;
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1i(gl.getUniformLocation(this.program, 'opaque'), opaque ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return gl.getError() === gl.NO_ERROR ? canvas : null;
  }
}

/** These jump from one colour to the next, which a table with gaps would blur. */
const jumps = (adj: Adjustments) => adj.exact?.type === 'threshold' || adj.exact?.type === 'posterize';

let table: ColorTable | null | undefined;

function onGpu(source: HTMLCanvasElement, adj: Adjustments, opaque: boolean, allowSoftware: boolean): HTMLCanvasElement | null {
  try {
    table ??= new ColorTable();
    if (table.software && !allowSoftware) return null;
    const result = table.run(source, adj, opaque);
    if (!result) table = null;
    return result;
  } catch (err) {
    console.info('[ReImaage] Adjustments run without the graphics card:', err);
    table = null;
    return null;
  }
}

/**
 * Changes the canvas in place. `fast` allows small rounding differences and is meant for the screen, never for export.
 * `opaque` makes every pixel that is not empty fully opaque. `allowSoftware` lets tests check the shader anywhere.
 */
export function adjustCanvas(canvas: HTMLCanvasElement, adj: Adjustments, { fast = false, opaque = false, allowSoftware = false } = {}): void {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d')!;
  if (fast && !jumps(adj) && table !== null && width * height >= GPU_PIXELS) {
    const result = onGpu(canvas, adj, opaque, allowSoftware);
    if (result) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(result, 0, 0);
      return;
    }
  }
  const image = ctx.getImageData(0, 0, width, height);
  applyAdjustments(image.data, adj);
  if (opaque) for (let i = 3; i < image.data.length; i += 4) if (image.data[i]) image.data[i] = 255;
  ctx.putImageData(image, 0, 0);
}
