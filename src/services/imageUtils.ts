export async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    const cleanup = () => URL.revokeObjectURL(url);
    img.onload = () => { cleanup(); resolve(img); };
    img.onerror = () => { cleanup(); reject(new Error('Failed to load image')); };
    img.src = url;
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

export function safeFilename(name: string): string {
  return name.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 180) || 'export';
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
    if (d[i + 3] === 0) continue;
    r[d[i]]++;
    g[d[i + 1]]++;
    b[d[i + 2]]++;
  }
  return { r, g, b };
}

export function createCanvasFromImage(img: HTMLImageElement): HTMLCanvasElement {
  validateDimensions(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return canvas;
}

const MAX_CANVAS_DIMENSION = 16384;
const MAX_CANVAS_PIXELS = 268_435_456;

export function isValidSize(width: number, height: number): boolean {
  return Number.isInteger(width) && Number.isInteger(height) && width >= 1 && height >= 1 &&
    width <= MAX_CANVAS_DIMENSION && height <= MAX_CANVAS_DIMENSION && width * height <= MAX_CANVAS_PIXELS;
}

export function validateDimensions(width: number, height: number): void {
  if (!isValidSize(width, height)) throw new Error('Image dimensions are outside the supported range');
}
