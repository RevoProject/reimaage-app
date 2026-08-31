export function generateLayerThumbnail(
  sourceCanvas: HTMLCanvasElement,
  maxWidth: number = 64,
  maxHeight: number = 64
): string {
  const scale = Math.min(maxWidth / sourceCanvas.width, maxHeight / sourceCanvas.height);
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  return c.toDataURL('image/png');
}
