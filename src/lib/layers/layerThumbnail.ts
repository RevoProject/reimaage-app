import type { Layer } from '../../types/editor';

const CHECK = 4;

/** Small picture of a layer at its place in the document, on a checkerboard. */
export function drawLayerThumbnail(target: HTMLCanvasElement, layer: Layer, source: HTMLCanvasElement | undefined, docWidth: number, docHeight: number): void {
  const ctx = target.getContext('2d')!;
  const { width, height } = target;
  ctx.resetTransform();
  for (let y = 0; y < height; y += CHECK) {
    for (let x = 0; x < width; x += CHECK) {
      ctx.fillStyle = (x + y) / CHECK % 2 === 0 ? '#555' : '#444';
      ctx.fillRect(x, y, CHECK, CHECK);
    }
  }
  if (!source) return;
  const scale = Math.min(width / docWidth, height / docHeight);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate((width - docWidth * scale) / 2, (height - docHeight * scale) / 2);
  ctx.scale(scale, scale);
  ctx.drawImage(source, layer.x, layer.y);
}
