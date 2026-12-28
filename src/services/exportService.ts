import { editor } from '../stores/editor.svelte';
import { drawLayers, makeCanvas, type DrawOptions } from '../lib/rendering/composite';
import { canvasToBlob, downloadBlob, safeFilename, validateDimensions } from './imageUtils';

export type ExportFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'bmp' | 'tiff' | 'ico' | 'pdf' | 'svg';

export const exportFormats: Record<ExportFormat, { label: string; extension: string; lossy?: boolean; info: string }> = {
  png: { label: 'PNG', extension: 'png', info: 'PNG export is lossless and preserves transparency.' },
  jpeg: { label: 'JPG', extension: 'jpg', lossy: true, info: 'JPG export uses lossy compression. Higher quality = larger file.' },
  webp: { label: 'WebP', extension: 'webp', lossy: true, info: 'WebP export uses lossy compression. Supports transparency.' },
  gif: { label: 'GIF', extension: 'gif', info: 'GIF export has at most 256 colors. Pixels are either visible or fully transparent.' },
  tiff: { label: 'TIFF', extension: 'tif', info: 'TIFF export is lossless and preserves transparency.' },
  bmp: { label: 'BMP', extension: 'bmp', info: 'BMP export is lossless and not compressed, so files are large.' },
  ico: { label: 'ICO', extension: 'ico', info: 'ICO export contains square icons from 16 to 256 pixels.' },
  pdf: { label: 'PDF', extension: 'pdf', info: 'PDF export is one page with the picture, lossless.' },
  svg: { label: 'SVG', extension: 'svg', info: 'SVG export contains the picture as pixels, not as vector shapes.' },
};

export interface ExportOptions {
  filename: string;
  format: ExportFormat;
  width: number;
  height: number;
  quality: number;
  maintainAspect: boolean;
}

async function encode(canvas: HTMLCanvasElement, format: ExportFormat, quality: number): Promise<Blob> {
  if (format === 'png' || format === 'jpeg' || format === 'webp') {
    const type = `image/${format}`;
    const blob = await canvasToBlob(canvas, type, format === 'png' ? undefined : quality / 100);
    if (blob.type !== type) throw new Error(`this browser cannot write ${format.toUpperCase()} files`);
    return blob;
  }
  const write = await import('./formats/write');
  return { gif: write.writeGif, bmp: write.writeBmp, tiff: write.writeTiff, ico: write.writeIco, pdf: write.writePdf, svg: write.writeSvg }[format](canvas);
}

export async function exportCanvas(sourceCanvas: HTMLCanvasElement, options: ExportOptions): Promise<void> {
  validateDimensions(options.width, options.height);
  const quality = Math.min(100, Math.max(0, Number.isFinite(options.quality) ? options.quality : 90));
  const canvas = makeCanvas(options.width, options.height);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (options.format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(sourceCanvas, 0, 0, options.width, options.height);
  downloadBlob(await encode(canvas, options.format, quality), `${safeFilename(options.filename)}.${exportFormats[options.format].extension}`);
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

export function estimateFileSize(width: number, height: number, format: ExportFormat, quality: number): string {
  const pixels = width * height;
  if (exportFormats[format].lossy) return formatSize(pixels * 3 * (quality / 100) * 0.15);
  if (format === 'ico') return formatSize(60_000);
  return formatSize(pixels * { png: 1.5, gif: 0.6, tiff: 1.8, bmp: 3, pdf: 1.8, svg: 2 }[format as 'png']);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
