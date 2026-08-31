import type { Renderer, RenderCommand, RendererCapabilities, BackendType } from '../types';

export class Canvas2DRenderer implements Renderer {
  readonly backend: BackendType = 'canvas2d';
  readonly capabilities: RendererCapabilities;

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private maskImageCache: Map<string, HTMLImageElement> = new Map();
  private _initialized = false;

  constructor() {
    this.capabilities = {
      backend: 'canvas2d',
      available: true,
      maxTextureSize: 16384,
      extensions: [],
    };
  }

  initialize(canvas: HTMLCanvasElement): boolean {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this._initialized = !!this.ctx;
    return this._initialized;
  }

  render(command: RenderCommand): void {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;

    this.canvas.width = command.width;
    this.canvas.height = command.height;
    ctx.clearRect(0, 0, command.width, command.height);

    if (command.background === 'transparent') {
      this.drawCheckerboard(ctx, command.width, command.height);
    } else {
      ctx.fillStyle = command.background;
      ctx.fillRect(0, 0, command.width, command.height);
    }

    const blendMap: Record<string, GlobalCompositeOperation> = {
      'Normal': 'source-over', 'Multiply': 'multiply', 'Screen': 'screen',
      'Overlay': 'overlay', 'Darken': 'darken', 'Lighten': 'lighten',
      'Color Dodge': 'color-dodge', 'Color Burn': 'color-burn',
      'Hard Light': 'hard-light', 'Soft Light': 'soft-light',
      'Difference': 'difference', 'Exclusion': 'exclusion',
      'Hue': 'hue', 'Saturation': 'saturation',
      'Color': 'color', 'Luminosity': 'luminosity',
    };

    for (const layer of command.layers) {
      if (!layer.visible) continue;

      ctx.save();
      ctx.globalAlpha = layer.opacity / 100;
      ctx.globalCompositeOperation = blendMap[layer.blendMode] || 'source-over';

      if (layer.adjustments) {
        const adj = layer.adjustments;
        const filters: string[] = [];
        if (adj.brightness !== 0) filters.push(`brightness(${100 + adj.brightness}%)`);
        if (adj.contrast !== 0) filters.push(`contrast(${100 + adj.contrast}%)`);
        if (adj.saturation !== 0) filters.push(`saturate(${100 + adj.saturation}%)`);
        if (adj.exposure !== 0) filters.push(`brightness(${100 + adj.exposure * 50}%)`);
        if (adj.grayscale) filters.push('grayscale(100%)');
        if (adj.invert) filters.push('invert(100%)');
        if (filters.length > 0) ctx.filter = filters.join(' ');
      }

      const lx = layer.x ?? 0;
      const ly = layer.y ?? 0;

      if (layer.image) {
        ctx.drawImage(layer.image, lx, ly, command.width, command.height);
      }

      if (layer.drawCanvas) {
        ctx.drawImage(layer.drawCanvas, lx, ly);
      }

      if (layer.mask?.enabled && layer.mask.imageData) {
        let maskImg = this.maskImageCache.get(layer.mask.imageData);
        if (!maskImg) {
          maskImg = new Image();
          maskImg.src = layer.mask.imageData;
          this.maskImageCache.set(layer.mask.imageData, maskImg);
        }
        if (maskImg.complete && maskImg.naturalWidth > 0) {
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(maskImg, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      ctx.restore();
    }

    if (command.pixelGrid) {
      this.drawPixelGrid(ctx, command.width, command.height);
    }
  }

  resize(width: number, height: number): void {
    if (this.canvas) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  dispose(): void {
    this.canvas = null;
    this.ctx = null;
    this.maskImageCache.clear();
    this._initialized = false;
  }

  readPixels(x: number, y: number, w: number, h: number): ImageData | null {
    if (!this.ctx) return null;
    try {
      return this.ctx.getImageData(x, y, w, h);
    } catch {
      return null;
    }
  }

  private drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const size = 8;
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#cccccc' : '#999999';
        ctx.fillRect(x, y, size, size);
      }
    }
  }

  private drawPixelGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.4)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= w; x++) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }
}
