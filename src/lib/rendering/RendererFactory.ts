import type { Renderer, BackendType } from './types';
import { Canvas2DRenderer } from './backends/Canvas2DRenderer';
import { WebGLRenderer } from './backends/WebGLRenderer';
import { WebGPURenderer } from './backends/WebGPURenderer';

export type BackendPreference = 'auto' | BackendType;

let cachedCapabilities: { canvas2d: boolean; webgl2: boolean; webgpu: boolean } | null = null;

export function getCapabilities() {
  if (!cachedCapabilities) {
    const webgpu = new WebGPURenderer();
    const webgl = new WebGLRenderer();
    cachedCapabilities = {
      canvas2d: true,
      webgl2: webgl.capabilities.available,
      webgpu: webgpu.capabilities.available,
    };
  }
  return cachedCapabilities;
}

export function createRenderer(preference: BackendPreference = 'auto'): Renderer {
  if (preference === 'canvas2d') return new Canvas2DRenderer();

  if (preference === 'webgl2') {
    const r = new WebGLRenderer();
    if (r.capabilities.available && r.initialize(document.createElement('canvas'))) {
      r.dispose();
      return r;
    }
    console.warn('[ReImaage] WebGL2 not available. Falling back to Canvas2D.');
    return new Canvas2DRenderer();
  }

  if (preference === 'webgpu') {
    const r = new WebGPURenderer();
    if (r.capabilities.available) {
      console.warn('[ReImaage] WebGPU not yet implemented. Falling back to Canvas2D.');
    }
    return new Canvas2DRenderer();
  }

  const caps = getCapabilities();

  if (caps.webgl2) {
    const r = new WebGLRenderer();
    const initCanvas = document.createElement('canvas');
    if (r.initialize(initCanvas)) {
      r.dispose();
      return r;
    }
  }

  return new Canvas2DRenderer();
}
