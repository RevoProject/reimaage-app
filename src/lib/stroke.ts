/**
 * One brush, eraser, clone or mask stroke.
 *
 * Dabs are collected on a separate canvas and merged with the untouched original after every
 * segment. Overlapping dabs therefore never exceed the chosen opacity, and the selection can
 * have soft edges.
 */
import type { Bounds } from '../types/editor';
import { makeCanvas, touchCanvas } from './rendering/composite';
import { hexToRgb } from './pixels';
import { runWorkerJob } from './workers/workerClient';

export interface StrokeOptions {
  /** Canvas that receives the result. */
  target: HTMLCanvasElement;
  /** The same pixels before the stroke. */
  base: HTMLCanvasElement;
  /** Document position of the target's top left corner. */
  offsetX: number;
  offsetY: number;
  size: number;
  hardness: number;
  opacity: number;
  flow: number;
  square?: boolean;
  color: string;
  erase?: boolean;
  selection?: HTMLCanvasElement | null;
  /** Clone stamp: where to copy from, relative to the painted point. */
  clone?: { source: HTMLCanvasElement; dx: number; dy: number };
}

export function brushTip(size: number, hardness: number, flow: number, square: boolean, color: string): HTMLCanvasElement {
  const radius = Math.max(0.5, size / 2);
  const side = Math.ceil(radius * 2) + 2;
  const c = makeCanvas(side, side);
  const ctx = c.getContext('2d')!;
  const image = ctx.createImageData(side, side);
  const [r, g, b] = hexToRgb(color);
  const inner = radius * hardness;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const dx = Math.abs(x + 0.5 - side / 2), dy = Math.abs(y + 0.5 - side / 2);
      const dist = square ? Math.max(dx, dy) : Math.hypot(dx, dy);
      let alpha = Math.max(0, Math.min(1, radius - dist + 0.5));
      if (dist > inner && radius - inner > 1) {
        const t = Math.max(0, 1 - (dist - inner) / (radius - inner));
        alpha *= t * t * (3 - 2 * t);
      }
      const i = (y * side + x) * 4;
      image.data[i] = r; image.data[i + 1] = g; image.data[i + 2] = b;
      image.data[i + 3] = alpha * flow * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return c;
}

export class Stroke {
  private readonly o: StrokeOptions;
  private readonly tip: HTMLCanvasElement;
  private readonly paint: HTMLCanvasElement;
  private last: { x: number; y: number } | null = null;
  private sinceDab = 0;
  private area: Bounds | null = null;

  constructor(options: StrokeOptions) {
    this.o = options;
    this.tip = brushTip(options.size, options.hardness / 100, options.flow / 100, !!options.square, options.color);
    this.paint = makeCanvas(options.target.width, options.target.height);
  }

  /** Extends the stroke to a point given in document coordinates. */
  to(docX: number, docY: number): void {
    const x = docX - this.o.offsetX, y = docY - this.o.offsetY;
    const from = this.last ?? { x, y };
    const spacing = Math.max(1, this.o.size * 0.1);
    if (!this.last) {
      this.dab(x, y);
    } else {
      const length = Math.hypot(x - from.x, y - from.y);
      let at = spacing - this.sinceDab;
      for (; at <= length; at += spacing) {
        this.dab(from.x + ((x - from.x) * at) / length, from.y + ((y - from.y) * at) / length);
      }
      this.sinceDab = length - (at - spacing);
    }
    this.last = { x, y };
    const pad = this.tip.width / 2 + 2;
    this.merge({
      x: Math.min(from.x, x) - pad, y: Math.min(from.y, y) - pad,
      width: Math.abs(x - from.x) + pad * 2, height: Math.abs(y - from.y) + pad * 2,
    });
  }

  private dab(x: number, y: number): void {
    const half = this.tip.width / 2;
    const ctx = this.paint.getContext('2d')!;
    if (!this.o.clone) {
      ctx.drawImage(this.tip, x - half, y - half);
      return;
    }
    const { source, dx, dy } = this.o.clone;
    const left = Math.round(x - half), top = Math.round(y - half);
    const patch = makeCanvas(this.tip.width, this.tip.height);
    const p = patch.getContext('2d')!;
    p.drawImage(source, -(left + this.o.offsetX - Math.round(dx)), -(top + this.o.offsetY - Math.round(dy)));
    p.globalCompositeOperation = 'destination-in';
    p.drawImage(this.tip, 0, 0);
    ctx.drawImage(patch, left, top);
  }

  /** Everything painted so far within the selection. */
  private painted(x: number, y: number, w: number, h: number): HTMLCanvasElement {
    const patch = makeCanvas(w, h);
    const p = patch.getContext('2d')!;
    p.drawImage(this.paint, -x, -y);
    if (this.o.selection) {
      p.globalCompositeOperation = 'destination-in';
      p.drawImage(this.o.selection, -(x + this.o.offsetX), -(y + this.o.offsetY));
    }
    return patch;
  }

  /** Healing brush: once the stroke is finished, adapts the copied pixels to the colour and light around them. */
  async heal(): Promise<void> {
    const { target, base, clone, offsetX, offsetY } = this.o;
    if (!this.area || !clone) return;
    // Some untouched surroundings, because that is where the colour comes from.
    const x = Math.max(0, this.area.x - 8), y = Math.max(0, this.area.y - 8);
    const w = Math.min(target.width, this.area.x + this.area.width + 8) - x, h = Math.min(target.height, this.area.y + this.area.height + 8) - y;
    const pixels = (image: HTMLCanvasElement, dx: number, dy: number) => {
      const ctx = makeCanvas(w, h).getContext('2d')!;
      ctx.drawImage(image, dx, dy);
      return ctx.getImageData(0, 0, w, h).data;
    };
    const painted = this.painted(x, y, w, h);
    const alpha = pixels(painted, 0, 0);
    const healed = await runWorkerJob<Uint8ClampedArray<ArrayBuffer>>('heal', {
      target: pixels(base, -x, -y),
      source: pixels(clone.source, -(x + offsetX - Math.round(clone.dx)), -(y + offsetY - Math.round(clone.dy))),
      mask: Uint8Array.from({ length: w * h }, (_, i) => alpha[i * 4 + 3]),
      width: w, height: h,
    });
    const patch = makeCanvas(w, h);
    const p = patch.getContext('2d')!;
    p.putImageData(new ImageData(healed, w, h), 0, 0);
    p.globalCompositeOperation = 'destination-in';
    p.drawImage(painted, 0, 0);
    const ctx = target.getContext('2d')!;
    ctx.clearRect(x, y, w, h);
    ctx.drawImage(base, x, y, w, h, x, y, w, h);
    ctx.save();
    ctx.globalAlpha = this.o.opacity / 100;
    ctx.drawImage(patch, x, y);
    ctx.restore();
    touchCanvas(target);
  }

  private merge(area: Bounds): void {
    const { target, base } = this.o;
    const x = Math.max(0, Math.floor(area.x)), y = Math.max(0, Math.floor(area.y));
    const w = Math.min(target.width, Math.ceil(area.x + area.width)) - x;
    const h = Math.min(target.height, Math.ceil(area.y + area.height)) - y;
    if (w <= 0 || h <= 0) return;

    const a = this.area ?? { x, y, width: w, height: h };
    const left = Math.min(a.x, x), top = Math.min(a.y, y);
    this.area = { x: left, y: top, width: Math.max(a.x + a.width, x + w) - left, height: Math.max(a.y + a.height, y + h) - top };
    const patch = this.painted(x, y, w, h);
    const ctx = target.getContext('2d')!;
    ctx.clearRect(x, y, w, h);
    ctx.drawImage(base, x, y, w, h, x, y, w, h);
    ctx.save();
    ctx.globalAlpha = this.o.opacity / 100;
    ctx.globalCompositeOperation = this.o.erase ? 'destination-out' : 'source-over';
    ctx.drawImage(patch, x, y);
    ctx.restore();
    touchCanvas(target);
  }
}
