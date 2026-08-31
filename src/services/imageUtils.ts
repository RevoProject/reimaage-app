export async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}

export async function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to create blob'));
    }, type, quality);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  link.style.position = 'absolute';
  link.style.left = '-9999px';
  document.body.appendChild(link);
  
  // Use requestAnimationFrame to ensure DOM is updated before click
  requestAnimationFrame(() => {
    link.click();
    // Cleanup after a generous delay for mobile browsers
    setTimeout(() => {
      if (link.parentNode) document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 3000);
  });
}

export function resizeImage(
  img: HTMLImageElement | HTMLCanvasElement,
  width: number,
  height: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export function flipImage(
  canvas: HTMLCanvasElement,
  horizontal: boolean,
  vertical: boolean
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!;
  ctx.translate(horizontal ? out.width : 0, vertical ? out.height : 0);
  ctx.scale(horizontal ? -1 : 1, vertical ? -1 : 1);
  ctx.drawImage(canvas, 0, 0);
  return out;
}

export function rotateImage(canvas: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const newW = Math.round(canvas.width * cos + canvas.height * sin);
  const newH = Math.round(canvas.width * sin + canvas.height * cos);
  const out = document.createElement('canvas');
  out.width = newW;
  out.height = newH;
  const ctx = out.getContext('2d')!;
  ctx.translate(newW / 2, newH / 2);
  ctx.rotate(rad);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

export function applyBrightnessContrast(
  canvas: HTMLCanvasElement,
  brightness: number,
  contrast: number
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0);
  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imageData.data;
  const bFactor = brightness / 100;
  const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(cFactor * (d[i] - 128 + 128 + bFactor * 255 - 128) + 128, 0, 255);
    d[i + 1] = clamp(cFactor * (d[i + 1] - 128 + 128 + bFactor * 255 - 128) + 128, 0, 255);
    d[i + 2] = clamp(cFactor * (d[i + 2] - 128 + 128 + bFactor * 255 - 128) + 128, 0, 255);
  }
  ctx.putImageData(imageData, 0, 0);
  return out;
}

export function applySaturation(canvas: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0);
  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imageData.data;
  const s = amount / 100;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.2989 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = clamp(gray + s * (d[i] - gray), 0, 255);
    d[i + 1] = clamp(gray + s * (d[i + 1] - gray), 0, 255);
    d[i + 2] = clamp(gray + s * (d[i + 2] - gray), 0, 255);
  }
  ctx.putImageData(imageData, 0, 0);
  return out;
}

export function applyGrayscale(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0);
  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.2989 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = gray;
    d[i + 1] = gray;
    d[i + 2] = gray;
  }
  ctx.putImageData(imageData, 0, 0);
  return out;
}

export function computeHistogram(canvas: HTMLCanvasElement): { r: number[]; g: number[]; b: number[] } {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { r: Array(256).fill(0), g: Array(256).fill(0), b: Array(256).fill(0) };
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  const r = Array(256).fill(0);
  const g = Array(256).fill(0);
  const b = Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) {
    r[d[i]]++;
    g[d[i + 1]]++;
    b[d[i + 2]]++;
  }
  return { r, g, b };
}

export function createCanvasFromImage(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return canvas;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}
