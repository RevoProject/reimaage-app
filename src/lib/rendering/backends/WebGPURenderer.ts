import type { Renderer, RenderCommand, RendererCapabilities, BackendType } from '../types';

export class WebGPURenderer implements Renderer {
  readonly backend: BackendType = 'webgpu';
  readonly capabilities: RendererCapabilities;

  constructor() {
    this.capabilities = {
      backend: 'webgpu',
      available: typeof navigator !== 'undefined' && 'gpu' in navigator,
      maxTextureSize: 0,
      extensions: [],
    };
  }

  initialize(_canvas: HTMLCanvasElement): boolean {
    return false;
  }

  render(_command: RenderCommand): void {
    console.warn('[ReImaage] WebGPU renderer: not yet implemented.');
  }

  resize(_width: number, _height: number): void {}

  dispose(): void {}

  readPixels(_x: number, _y: number, _w: number, _h: number): ImageData | null {
    return null;
  }
}
