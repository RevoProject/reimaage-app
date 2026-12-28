import { loadImageFromFile, createCanvasFromImage } from './imageUtils';

export const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp';

export interface OpenedImage {
  canvas: HTMLCanvasElement;
  name: string;
  width: number;
  height: number;
}

/** Resolves to null when the dialog is closed without a choice. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function readImage(file: File): Promise<OpenedImage> {
  const img = await loadImageFromFile(file);
  const canvas = createCanvasFromImage(img);
  return { canvas, name: file.name, width: canvas.width, height: canvas.height };
}
