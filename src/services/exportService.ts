import { canvasToBlob, downloadBlob, loadImageFromFile, createCanvasFromImage } from './imageUtils';

export interface ExportOptions {
  filename: string;
  format: 'png' | 'jpeg' | 'webp';
  width: number;
  height: number;
  quality: number;
  maintainAspect: boolean;
}

export async function exportCanvas(sourceCanvas: HTMLCanvasElement, options: ExportOptions): Promise<void> {
  let exportCanvas: HTMLCanvasElement;

  if (sourceCanvas.width !== options.width || sourceCanvas.height !== options.height) {
    exportCanvas = document.createElement('canvas');
    exportCanvas.width = options.width;
    exportCanvas.height = options.height;
    const ctx = exportCanvas.getContext('2d')!;
    if (options.format === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    }
    ctx.drawImage(sourceCanvas, 0, 0, options.width, options.height);
  } else {
    exportCanvas = sourceCanvas;
  }

  const mimeType = options.format === 'png' ? 'image/png' : options.format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  const quality = (options.format === 'jpeg' || options.format === 'webp') ? options.quality / 100 : undefined;
  const blob = await canvasToBlob(exportCanvas, mimeType, quality as number | undefined);
  const ext = options.format === 'png' ? '.png' : options.format === 'jpeg' ? '.jpg' : '.webp';
  downloadBlob(blob, `${options.filename}${ext}`);
}

export async function quickExportPng(sourceCanvas: HTMLCanvasElement, filename: string): Promise<void> {
  const blob = await canvasToBlob(sourceCanvas, 'image/png');
  downloadBlob(blob, `${filename}.png`);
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
