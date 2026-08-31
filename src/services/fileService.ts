import { loadImageFromFile, createCanvasFromImage } from './imageUtils';

export interface OpenedImage {
  canvas: HTMLCanvasElement;
  name: string;
  width: number;
  height: number;
}

export async function openImageFile(): Promise<OpenedImage | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      try {
        const img = await loadImageFromFile(file);
        const canvas = createCanvasFromImage(img);
        resolve({
          canvas,
          name: file.name,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      } catch {
        resolve(null);
      }
    };
    input.click();
  });
}

export async function openProjectFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.reevimg,.reimage,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      try {
        const text = await file.text();
        resolve(text);
      } catch {
        resolve(null);
      }
    };
    input.click();
  });
}

export async function importImageFile(): Promise<OpenedImage | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      try {
        const img = await loadImageFromFile(file);
        const canvas = createCanvasFromImage(img);
        resolve({ canvas, name: file.name, width: img.naturalWidth, height: img.naturalHeight });
      } catch { resolve(null); }
    };
    input.click();
  });
}

export function acceptedImageTypes(): string[] {
  return ['image/png', 'image/jpeg', 'image/webp'];
}
