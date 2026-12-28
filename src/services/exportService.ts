import { editor } from '../stores/editor.svelte';
import { drawLayers, makeCanvas, type DrawOptions } from '../lib/rendering/composite';
import { canvasToBlob, downloadBlob, safeFilename, validateDimensions } from './imageUtils';

export interface ExportOptions {
  filename: string;
  format: 'png' | 'jpeg' | 'webp';
  width: number;
  height: number;
  quality: number;
  maintainAspect: boolean;
}

export async function exportCanvas(sourceCanvas: HTMLCanvasElement, options: ExportOptions): Promise<void> {
  validateDimensions(options.width, options.height);
  const quality = Math.min(100, Math.max(0, Number.isFinite(options.quality) ? options.quality : 90));
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = options.width;
  exportCanvas.height = options.height;
  const ctx = exportCanvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (options.format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  }
  ctx.drawImage(sourceCanvas, 0, 0, options.width, options.height);

  const mimeType = options.format === 'png' ? 'image/png' : options.format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  const encodedQuality = (options.format === 'jpeg' || options.format === 'webp') ? quality / 100 : undefined;
  const blob = await canvasToBlob(exportCanvas, mimeType, encodedQuality);
  if (blob.type !== mimeType) throw new Error(`this browser cannot write ${options.format.toUpperCase()} files`);
  const ext = options.format === 'png' ? '.png' : options.format === 'jpeg' ? '.jpg' : '.webp';
  downloadBlob(blob, `${safeFilename(options.filename)}${ext}`);
}

/** The finished picture with real transparency and without anything that belongs only to the view. */
export function exportDocument(reuse?: HTMLCanvasElement | null, options?: DrawOptions): HTMLCanvasElement {
  const { width, height, background } = editor.canvas;
  const canvas = reuse?.width === width && reuse.height === height ? reuse : makeCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);
  if (background !== 'transparent') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  drawLayers(ctx, editor.layers, editor.layerCanvases, width, height, { ...options, base: background });
  return canvas;
}

export function estimateFileSize(width: number, height: number, format: 'png' | 'jpeg' | 'webp', quality: number): string {
  const pixels = width * height;
  if (format === 'png') {
    const bytes = pixels * 3 * 0.5;
    return formatSize(bytes);
  }
  const bytes = pixels * 3 * (quality / 100) * 0.15;
  return formatSize(bytes);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
