/** Layer styles that need more than shadows and blurs: gradient overlay, satin, bevel. */
import type { Bounds, LayerStyles } from '../../types/editor';
import { hexToRgb } from '../pixels';
import { blurredShape, makeCanvas } from './composite';

type Style<K extends keyof LayerStyles> = NonNullable<LayerStyles[K]>;

/** Fills the whole canvas; the box decides where the gradient begins and ends. */
export function fillGradient(canvas: HTMLCanvasElement, g: Pick<Style<'gradientOverlay'>, 'stops' | 'style' | 'angle' | 'scale' | 'reverse' | 'offset'>, box: Bounds): void {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d')!;
  const angle = (g.angle * Math.PI) / 180, cos = Math.cos(angle), sin = -Math.sin(angle);
  const half = Math.max(1e-3, (Math.min(box.width / 2 / Math.max(Math.abs(cos), 1e-6), box.height / 2 / Math.max(Math.abs(sin), 1e-6)) * g.scale) / 100);
  const x = box.x + box.width * (0.5 + (g.offset?.x ?? 0)), y = box.y + box.height * (0.5 + (g.offset?.y ?? 0));
  const stops = g.stops.map(s => {
    const [r, gr, b] = hexToRgb(s.color);
    return { at: Math.min(1, Math.max(0, g.reverse ? 1 - s.at : s.at)), color: `rgba(${r}, ${gr}, ${b}, ${s.opacity})` };
  });
  if (g.reverse) stops.reverse();
  const addStops = (gradient: CanvasGradient) => { for (const s of stops) gradient.addColorStop(s.at, s.color); return gradient; };

  if (g.style === 'diamond') {
    // The canvas has no diamonds, so the colours come from a line drawn once.
    const line = makeCanvas(1024, 1), l = line.getContext('2d')!;
    l.fillStyle = addStops(l.createLinearGradient(0, 0, 1024, 0));
    l.fillRect(0, 0, 1024, 1);
    const colors = new Uint32Array(l.getImageData(0, 0, 1024, 1).data.buffer);
    const image = ctx.createImageData(w, h), out = new Uint32Array(image.data.buffer);
    for (let i = 0; i < out.length; i++) {
      const dx = (i % w) - x, dy = Math.floor(i / w) - y;
      out[i] = colors[Math.min(1023, Math.round((1023 * (Math.abs(dx * cos + dy * sin) + Math.abs(dy * cos - dx * sin))) / half))];
    }
    ctx.putImageData(image, 0, 0);
    return;
  }
  const dx = cos * half, dy = sin * half;
  if (g.style === 'radial') ctx.fillStyle = addStops(ctx.createRadialGradient(x, y, 0, x, y, half));
  else if (g.style === 'angle') ctx.fillStyle = addStops(ctx.createConicGradient(Math.atan2(dy, dx), x, y));
  else {
    const gradient = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
    if (g.style === 'reflected') for (const side of [-1, 1]) for (const s of stops) gradient.addColorStop(0.5 + (side * s.at) / 2, s.color);
    else addStops(gradient);
    ctx.fillStyle = gradient;
  }
  ctx.fillRect(0, 0, w, h);
}

/** Soft folds: the difference between two shifted, blurred copies of the shape. */
export function satin(content: HTMLCanvasElement, s: Style<'satin'>): HTMLCanvasElement {
  const a = (s.angle * Math.PI) / 180, dx = Math.cos(a) * s.distance, dy = -Math.sin(a) * s.distance;
  const { width: w, height: h } = content;
  const pixels = (side: number) => blurredShape(content, '#000000', s.size, dx * side, dy * side).getContext('2d')!.getImageData(0, 0, w, h);
  const one = pixels(1), two = pixels(-1);
  const [r, g, b] = hexToRgb(s.color);
  for (let i = 0; i < one.data.length; i += 4) {
    const fold = Math.abs(one.data[i + 3] - two.data[i + 3]);
    one.data[i] = r; one.data[i + 1] = g; one.data[i + 2] = b; one.data[i + 3] = s.invert ? 255 - fold : fold;
  }
  const out = makeCanvas(w, h);
  out.getContext('2d')!.putImageData(one, 0, 0);
  return out;
}

/** Light and shade on the slope that a blurred copy of the shape forms. */
export function bevel(content: HTMLCanvasElement, s: Style<'bevel'>, bounds: Bounds | null): { highlight: HTMLCanvasElement; shadow: HTMLCanvasElement } {
  const { width, height } = content;
  const highlight = makeCanvas(width, height), shadow = makeCanvas(width, height);
  if (!bounds || s.size <= 0) return { highlight, shadow };
  // Only the surroundings of the layer matter. The margin also keeps the document's edge from cutting the slope.
  const pad = Math.ceil(s.size * 1.5) + 2, w = bounds.width + pad * 2, h = bounds.height + pad * 2;
  const near = makeCanvas(w, h);
  near.getContext('2d')!.drawImage(content, pad - bounds.x, pad - bounds.y);
  const slope = blurredShape(near, '#000000', s.size).getContext('2d')!.getImageData(0, 0, w, h).data;
  const a = (s.angle * Math.PI) / 180, tilt = (s.altitude * Math.PI) / 180;
  const lx = Math.cos(a) * Math.cos(tilt), ly = -Math.sin(a) * Math.cos(tilt), lz = Math.sin(tilt);
  const steep = ((s.depth / 100) * s.size * (s.direction === 'down' ? -1 : 1)) / 2 / 255;
  const parts = [s.highlightColor, s.shadowColor].map(color => {
    const canvas = makeCanvas(w, h), image = canvas.getContext('2d')!.createImageData(w, h), [r, g, b] = hexToRgb(color);
    for (let i = 0; i < image.data.length; i += 4) { image.data[i] = r; image.data[i + 1] = g; image.data[i + 2] = b; }
    return { canvas, image };
  });
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4 + 3;
      const nx = (slope[i - 4] - slope[i + 4]) * steep, ny = (slope[i - w * 4] - slope[i + w * 4]) * steep;
      if (nx === 0 && ny === 0) continue;
      const light = (nx * lx + ny * ly + lz) / Math.hypot(nx, ny, 1) - lz;
      if (light > 0) parts[0].image.data[i] = (255 * light) / Math.max(1 - lz, 0.05);
      else parts[1].image.data[i] = (255 * -light) / Math.max(lz, 0.05);
    }
  }
  [highlight, shadow].forEach((target, n) => {
    const { canvas, image } = parts[n];
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    const ctx = target.getContext('2d')!;
    ctx.drawImage(s.soften > 0 ? blurredShape(canvas, n ? s.shadowColor : s.highlightColor, s.soften) : canvas, bounds.x - pad, bounds.y - pad);
    if (s.style === 'emboss') return;
    ctx.globalCompositeOperation = s.style === 'outer' ? 'destination-out' : 'destination-in';
    ctx.drawImage(content, 0, 0);
  });
  return { highlight, shadow };
}
