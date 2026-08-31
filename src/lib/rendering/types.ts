import type { BlendMode } from '../../types/editor';

export type BackendType = 'canvas2d' | 'webgl2' | 'webgpu';

export interface RenderViewport {
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
  fitToScreen: boolean;
}

export interface RenderLayer {
  id: string;
  visible: boolean;
  opacity: number;
  blendMode: BlendMode;
  x: number;
  y: number;
  image?: HTMLImageElement;
  drawCanvas?: HTMLCanvasElement;
  mask?: { enabled: boolean; imageData: string };
  adjustments?: {
    brightness: number;
    contrast: number;
    saturation: number;
    exposure: number;
    grayscale: boolean;
    invert: boolean;
  };
}

export interface RenderCommand {
  width: number;
  height: number;
  background: string;
  layers: RenderLayer[];
  viewport: RenderViewport;
  pixelGrid?: boolean;
}

export interface RendererCapabilities {
  backend: BackendType;
  available: boolean;
  maxTextureSize: number;
  extensions: string[];
}

export interface Renderer {
  readonly backend: BackendType;
  readonly capabilities: RendererCapabilities;

  initialize(canvas: HTMLCanvasElement): boolean;
  render(command: RenderCommand): void;
  resize(width: number, height: number): void;
  dispose(): void;
  readPixels(x: number, y: number, w: number, h: number): ImageData | null;
}
