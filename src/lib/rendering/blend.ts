/** Blend modes: those the browser knows, and Photoshop's others calculated pixel by pixel. */
import type { BlendMode } from '../../types/editor';

const operations: Partial<Record<BlendMode, GlobalCompositeOperation>> = {
  'Pass Through': 'source-over', 'Normal': 'source-over', 'Multiply': 'multiply', 'Screen': 'screen', 'Overlay': 'overlay', 'Darken': 'darken',
  'Lighten': 'lighten', 'Color Dodge': 'color-dodge', 'Color Burn': 'color-burn', 'Hard Light': 'hard-light',
  'Soft Light': 'soft-light', 'Difference': 'difference', 'Exclusion': 'exclusion', 'Hue': 'hue',
  'Saturation': 'saturation', 'Color': 'color', 'Luminosity': 'luminosity',
};

/** In the order of Photoshop's menu. Groups have 'Pass Through' as well. */
export const blendModes: BlendMode[] = [
  'Normal', 'Dissolve', 'Darken', 'Multiply', 'Color Burn', 'Linear Burn', 'Darker Color', 'Lighten', 'Screen', 'Color Dodge', 'Linear Dodge',
  'Lighter Color', 'Overlay', 'Soft Light', 'Hard Light', 'Vivid Light', 'Linear Light', 'Pin Light', 'Hard Mix', 'Difference', 'Exclusion',
  'Subtract', 'Divide', 'Hue', 'Saturation', 'Color', 'Luminosity',
];

const min = Math.min, max = Math.max;
/** Backdrop b and source s of one channel, 0..1. */
const channels: Partial<Record<BlendMode, (b: number, s: number) => number>> = {
  'Linear Burn': (b, s) => max(0, b + s - 1),
  'Linear Dodge': (b, s) => min(1, b + s),
  'Vivid Light': (b, s) => (s <= 0 ? 0 : s >= 1 ? 1 : s <= 0.5 ? max(0, 1 - (1 - b) / (2 * s)) : min(1, b / (2 * (1 - s)))),
  'Linear Light': (b, s) => max(0, min(1, b + 2 * s - 1)),
  'Pin Light': (b, s) => (s > 0.5 ? max(b, 2 * s - 1) : min(b, 2 * s)),
  'Hard Mix': (b, s) => (b + s > 1 || (b + s === 1 && b > 0.5) ? 1 : 0),
  'Subtract': (b, s) => max(0, b - s),
  'Divide': (b, s) => (s <= 0 ? (b > 0 ? 1 : 0) : min(1, b / s)),
};

/** Always the same speckles in the same place. */
function noise(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Draws the canvas in document pixels; the context must not be transformed. */
export function blend(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, x: number, y: number, mode: BlendMode, opacity: number): void {
  const operation = operations[mode];
  const separate = channels[mode];
  if (operation || (!separate && mode !== 'Dissolve' && mode !== 'Darker Color' && mode !== 'Lighter Color')) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = operation ?? 'source-over';
    ctx.drawImage(canvas, x, y);
    ctx.restore();
    return;
  }
  x = Math.round(x); y = Math.round(y);
  const left = max(0, x), top = max(0, y);
  const w = min(ctx.canvas.width, x + canvas.width) - left, h = min(ctx.canvas.height, y + canvas.height) - top;
  if (w <= 0 || h <= 0) return;
  const below = ctx.getImageData(left, top, w, h), d = below.data;
  const s = canvas.getContext('2d')!.getImageData(left - x, top - y, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    let as = (s[i + 3] / 255) * opacity;
    if (as === 0) continue;
    if (mode === 'Dissolve') {
      const n = i / 4;
      if (noise(left + (n % w), top + Math.floor(n / w)) >= as) continue;
      as = 1;
    }
    const ab = d[i + 3] / 255, out = as + ab - as * ab;
    const whole = mode === 'Darker Color' || mode === 'Lighter Color';
    const takeBelow = whole && (0.3 * (d[i] - s[i]) + 0.59 * (d[i + 1] - s[i + 1]) + 0.11 * (d[i + 2] - s[i + 2]) > 0) === (mode === 'Lighter Color');
    for (let c = i; c < i + 3; c++) {
      const b = d[c] / 255, v = s[c] / 255;
      const mixed = separate ? separate(b, v) : takeBelow ? b : v;
      d[c] = (255 * (as * (1 - ab) * v + as * ab * mixed + (1 - as) * ab * b)) / out;
    }
    d[i + 3] = out * 255;
  }
  ctx.putImageData(below, left, top);
}
