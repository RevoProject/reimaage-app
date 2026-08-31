import type { Renderer, RenderCommand, RendererCapabilities, BackendType } from '../types';

const VERT_SRC = `#version 300 es
  in vec2 a_position;
  in vec2 a_texCoord;
  out vec2 v_texCoord;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

const FRAG_SRC = `#version 300 es
  precision mediump float;
  in vec2 v_texCoord;
  uniform sampler2D u_texture;
  uniform float u_opacity;
  void main() {
    vec4 color = texture(u_texture, v_texCoord);
    color.a *= u_opacity;
    gl_FragColor = color;
  }
`;

export class WebGLRenderer implements Renderer {
  readonly backend: BackendType = 'webgl2';
  readonly capabilities: RendererCapabilities;

  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private posBuffer: WebGLBuffer | null = null;
  private texBuffer: WebGLBuffer | null = null;
  private _initialized = false;
  private supportFlags = {
    compositing: true,
    opacity: true,
    transforms: false,
    normalBlend: true,
    masks: false,
    advancedBlendModes: false,
    cssAdjustments: false,
  };

  constructor() {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    this.capabilities = {
      backend: 'webgl2',
      available: !!gl,
      maxTextureSize: gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0,
      extensions: gl ? gl.getSupportedExtensions() ?? [] : [],
    };
    if (gl) {
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      loseCtx?.loseContext();
    }
  }

  initialize(canvas: HTMLCanvasElement): boolean {
    if (!this.capabilities.available) return false;
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { premultipliedAlpha: false });
    if (!this.gl) return false;

    const gl = this.gl;

    const vert = this.compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const frag = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vert || !frag) return false;

    this.program = gl.createProgram()!;
    gl.attachShader(this.program, vert);
    gl.attachShader(this.program, frag);
    gl.linkProgram(this.program);

    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      console.error('[ReImaage WebGL2] Program link failed:', gl.getProgramInfoLog(this.program));
      return false;
    }

    const positions = new Float32Array([
      -1, -1,  1, -1,  -1, 1,
      -1,  1,  1, -1,   1, 1,
    ]);
    const texCoords = new Float32Array([
      0, 0,  1, 0,  0, 1,
      0, 1,  1, 0,  1, 1,
    ]);

    this.posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    this.texBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);

    this._initialized = true;
    return true;
  }

  render(command: RenderCommand): void {
    if (!this.gl || !this.canvas || !this.program) return;
    const gl = this.gl;

    this.canvas.width = command.width;
    this.canvas.height = command.height;
    gl.viewport(0, 0, command.width, command.height);

    if (command.background === 'transparent') {
      gl.clearColor(0, 0, 0, 0);
    } else {
      const bg = this.hexToRgb(command.background);
      gl.clearColor(bg.r, bg.g, bg.b, 1);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);

    const posLoc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texLoc = gl.getAttribLocation(this.program, 'a_texCoord');
    gl.enableVertexAttribArray(texLoc);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texBuffer);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    const opacityLoc = gl.getUniformLocation(this.program, 'u_opacity');
    const textureLoc = gl.getUniformLocation(this.program, 'u_texture');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    for (const layer of command.layers) {
      if (!layer.visible) continue;

      const tex = this.createLayerTexture(gl, layer, command.width, command.height);
      if (!tex) continue;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(textureLoc, 0);
      gl.uniform1f(opacityLoc, layer.opacity / 100);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.deleteTexture(tex);
    }
  }

  private createLayerTexture(gl: WebGL2RenderingContext, layer: { image?: HTMLImageElement; drawCanvas?: HTMLCanvasElement; x?: number; y?: number }, w: number, h: number): WebGLTexture | null {
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;

    if (layer.image) {
      ctx.drawImage(layer.image, layer.x ?? 0, layer.y ?? 0, w, h);
    }
    if (layer.drawCanvas) {
      ctx.drawImage(layer.drawCanvas, layer.x ?? 0, layer.y ?? 0);
    }

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreen);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return tex;
  }

  resize(width: number, height: number): void {
    if (this.canvas) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  dispose(): void {
    if (this.gl) {
      if (this.program) this.gl.deleteProgram(this.program);
      if (this.posBuffer) this.gl.deleteBuffer(this.posBuffer);
      if (this.texBuffer) this.gl.deleteBuffer(this.texBuffer);
    }
    this.canvas = null;
    this.gl = null;
    this.program = null;
    this._initialized = false;
  }

  readPixels(x: number, y: number, w: number, h: number): ImageData | null {
    if (!this.gl || !this.canvas) return null;
    const pixels = new Uint8ClampedArray(w * h * 4);
    this.gl.readPixels(x, this.canvas.height - y - h, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, pixels);
    const imageData = new ImageData(pixels, w, h);
    const flipped = new ImageData(w, h);
    for (let row = 0; row < h; row++) {
      const srcOffset = (h - 1 - row) * w * 4;
      const dstOffset = row * w * 4;
      flipped.data.set(imageData.data.subarray(srcOffset, srcOffset + w * 4), dstOffset);
    }
    return flipped;
  }

  getSupportedFeatures() {
    return { ...this.supportFlags };
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[ReImaage WebGL2] Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16) / 255,
      g: parseInt(result[2], 16) / 255,
      b: parseInt(result[3], 16) / 255,
    } : { r: 1, g: 1, b: 1 };
  }
}
