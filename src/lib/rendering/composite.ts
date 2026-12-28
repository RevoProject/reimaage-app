/** Draws layers with their adjustments, masks, styles and blend modes. Used for the view, export, merge and PSD. */
import type { BlendMode, Bounds, Layer, LayerStyles } from '../../types/editor';
import { childrenOf } from '../layers/layerTree';
import { hasAdjustments } from '../pixels';
import { adjustCanvas } from './adjust';
import { blend } from './blend';
import { bevel, fillGradient, satin } from './effects';

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

export function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height);
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}

// Canvases have no change notification, so whoever draws on one reports it with touchCanvas().
const versions = new WeakMap<HTMLCanvasElement, number>();
let versionCounter = 0;

export function touchCanvas(canvas: HTMLCanvasElement): void {
  versions.set(canvas, ++versionCounter);
}

function versionOf(canvas: HTMLCanvasElement | undefined): number {
  if (!canvas) return 0;
  if (!versions.has(canvas)) touchCanvas(canvas);
  return versions.get(canvas)!;
}

const boundsCache = new WeakMap<HTMLCanvasElement, { version: number; bounds: Bounds | null }>();

/** Smallest rectangle holding every visible pixel, in the canvas's own coordinates. */
export function contentBounds(canvas: HTMLCanvasElement): Bounds | null {
  const version = versionOf(canvas);
  const cached = boundsCache.get(canvas);
  if (cached?.version === version) return cached.bounds;
  const { width: w, height: h } = canvas;
  const d = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      maxY = y;
    }
  }
  const bounds = maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  boundsCache.set(canvas, { version, bounds });
  return bounds;
}

function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = cloneCanvas(src);
  const ctx = c.getContext('2d')!;
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Grows the shape by the given number of pixels. */
export function dilate(src: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const out = cloneCanvas(src);
  if (radius <= 0) return out;
  const ctx = out.getContext('2d')!;
  for (let r = radius; r > 0.5; r = r > 4 ? r / 2 : 0) {
    const steps = Math.min(96, Math.max(16, Math.ceil(r * 3)));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(src, Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  return out;
}

/** Everything the shape does not cover, on a canvas enlarged by `pad` on each side. */
export function inverted(src: HTMLCanvasElement, pad = 0, color = '#ffffff'): HTMLCanvasElement {
  const c = makeCanvas(src.width + pad * 2, src.height + pad * 2);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(src, pad, pad);
  return c;
}

/** Shrinks the shape by the given number of pixels; the canvas edge counts as an edge of the shape. */
export function erode(src: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const pad = Math.ceil(radius) + 1;
  const grown = dilate(inverted(src, pad), radius);
  const out = cloneCanvas(src);
  const ctx = out.getContext('2d')!;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(grown, -pad, -pad);
  return out;
}

/** The shape's silhouette in one colour, blurred and shifted. Uses canvas shadows, which every browser supports. */
export function blurredShape(src: HTMLCanvasElement, color: string, blur: number, dx = 0, dy = 0): HTMLCanvasElement {
  const out = makeCanvas(src.width, src.height);
  const ctx = out.getContext('2d')!;
  const away = src.width * 2 + 1000;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = away + dx;
  ctx.shadowOffsetY = dy;
  ctx.drawImage(src, -away, 0);
  return out;
}

interface Piece { canvas: HTMLCanvasElement; mode: BlendMode; opacity: number }
/** Shadows lie under the layer; the other effects cover it and the layers clipped to it, each with its own blend mode. */
interface Parts { under: Piece[]; main: HTMLCanvasElement; x: number; y: number; over: Piece[] }

const anyStyle = (s: LayerStyles | undefined) => !!s && Object.values(s).some(v => v?.enabled);

function needsParts(layer: Layer): boolean {
  return hasAdjustments(layer.adjustments) || !!(layer.mask?.enabled && layer.mask.canvas) || layer.cornerRadius > 0 ||
    anyStyle(layer.styles) || (layer.fill ?? 100) < 100;
}

function buildParts(layer: Layer, source: HTMLCanvasElement, x: number, y: number, w: number, h: number, fast: boolean): Parts {
  const content = makeCanvas(w, h);
  const ctx = content.getContext('2d')!;
  ctx.drawImage(source, x, y);

  if (hasAdjustments(layer.adjustments)) adjustCanvas(content, layer.adjustments, { fast });
  if (layer.cornerRadius > 0) {
    const b = contentBounds(source);
    if (b) {
      const r = Math.min(layer.cornerRadius, b.width / 2, b.height / 2);
      const l = b.x + x, t = b.y + y, rt = l + b.width, bt = t + b.height;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      ctx.moveTo(l + r, t);
      ctx.arcTo(rt, t, rt, bt, r); ctx.arcTo(rt, bt, l, bt, r); ctx.arcTo(l, bt, l, t, r); ctx.arcTo(l, t, rt, t, r);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  if (layer.mask?.enabled && layer.mask.canvas) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(layer.mask.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  const fill = (layer.fill ?? 100) / 100;
  const styles = layer.styles;
  if (!anyStyle(styles) && fill === 1) return { under: [], main: content, x: 0, y: 0, over: [] };

  const main = makeCanvas(w, h);
  const m = main.getContext('2d')!;
  m.globalAlpha = fill;
  m.drawImage(content, 0, 0);
  const under: Piece[] = [], over: Piece[] = [];

  /** Paints an effect only where the layer has pixels. */
  const inside = (effect: HTMLCanvasElement, mode: BlendMode, opacity: number) => {
    const e = effect.getContext('2d')!;
    e.globalCompositeOperation = 'destination-in';
    e.drawImage(content, 0, 0);
    over.push({ canvas: effect, mode, opacity });
  };
  const offset = (angle: number, distance: number) => {
    const a = (angle * Math.PI) / 180;
    return [-Math.cos(a) * distance, Math.sin(a) * distance];
  };
  /** Blurred outside of the shape, cropped back to the document size. */
  const fromEdges = (color: string, size: number, spread: number, dx: number, dy: number) => {
    const pad = Math.ceil(size + spread + Math.hypot(dx, dy)) + 2;
    const shape = blurredShape(dilate(inverted(content, pad, color), spread), color, size, dx, dy);
    const out = makeCanvas(w, h);
    out.getContext('2d')!.drawImage(shape, -pad, -pad);
    return out;
  };

  const { dropShadow: ds, outerGlow: og, colorOverlay: co, innerGlow: ig, innerShadow: is, stroke: st, gradientOverlay: go, satin: sa, bevel: be } = styles ?? {};
  if (ds?.enabled) {
    const [dx, dy] = offset(ds.angle, ds.distance);
    under.push({ canvas: blurredShape(dilate(content, ds.spread), ds.color, ds.size, dx, dy), mode: ds.blendMode ?? 'Normal', opacity: ds.opacity / 100 });
  }
  if (og?.enabled) {
    under.push({ canvas: blurredShape(dilate(content, og.spread), og.color, og.size), mode: og.blendMode, opacity: og.opacity / 100 });
  }
  // An almost empty layer must not reveal the shadow under itself.
  if (fill < 1) for (const { canvas } of under) draw(canvas.getContext('2d')!, content, 0, 0, 'destination-out', 1);
  if (go?.enabled) {
    const b = contentBounds(content);
    if (b) {
      const painted = makeCanvas(w, h);
      fillGradient(painted, go, b);
      inside(painted, go.blendMode, go.opacity / 100);
    }
  }
  if (co?.enabled) inside(tinted(content, co.color), co.blendMode, co.opacity / 100);
  if (sa?.enabled) inside(satin(content, sa), sa.blendMode, sa.opacity / 100);
  if (ig?.enabled) inside(fromEdges(ig.color, ig.size, ig.spread, 0, 0), ig.blendMode, ig.opacity / 100);
  if (is?.enabled) {
    const [dx, dy] = offset(is.angle, is.distance);
    inside(fromEdges(is.color, is.size, 0, dx, dy), is.blendMode ?? 'Normal', is.opacity / 100);
  }
  if (st?.enabled && st.size > 0) {
    const out = st.position === 'outside' ? st.size : st.position === 'center' ? st.size / 2 : 0;
    const band = tinted(dilate(content, out), st.color);
    const b = band.getContext('2d')!;
    b.globalCompositeOperation = 'destination-out';
    b.drawImage(st.position === 'outside' ? content : erode(content, st.size - out), 0, 0);
    over.push({ canvas: band, mode: st.blendMode ?? 'Normal', opacity: (st.opacity ?? 100) / 100 });
  }
  if (be?.enabled) {
    const { highlight, shadow } = bevel(content, be, contentBounds(content));
    over.push({ canvas: highlight, mode: be.highlightMode ?? 'Screen', opacity: be.highlightOpacity / 100 }, { canvas: shadow, mode: be.shadowMode ?? 'Multiply', opacity: be.shadowOpacity / 100 });
  }
  return { under, main, x: 0, y: 0, over };
}

/** The canvas drawn through a matrix onto a new canvas of the given size. */
export function transformed(src: HTMLCanvasElement, matrix: DOMMatrix, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(matrix);
  ctx.drawImage(src, x, y);
  return c;
}

/** Shifts a mask; uncovered space continues whatever was at the edge. */
export function shiftMask(src: HTMLCanvasElement, dx: number, dy: number): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const c = makeCanvas(w, h);
  if (Math.abs(dx) >= w || Math.abs(dy) >= h) return c;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, dx, dy);
  if (dx > 0) ctx.drawImage(src, 0, 0, 1, h, 0, dy, dx, h);
  if (dx < 0) ctx.drawImage(src, w - 1, 0, 1, h, w + dx, dy, -dx, h);
  if (dy > 0) ctx.drawImage(c, 0, dy, w, 1, 0, 0, w, dy);
  if (dy < 0) ctx.drawImage(c, 0, h + dy - 1, w, 1, 0, h + dy, w, -dy);
  return c;
}

/** Layers shown through a transformation that has not been applied to their pixels yet. */
export interface LayerPreview { layerIds: string[]; matrix: DOMMatrix }

export interface DrawOptions {
  preview?: LayerPreview | null;
  /** Layer left out, because something else stands in for it. */
  hide?: string | null;
  /** Speed matters more than exact rounding. For the screen only. */
  fast?: boolean;
  /** Names what is already on the canvas. Without it the results of adjustment layers cannot be reused. */
  base?: string;
}

interface Scene extends DrawOptions {
  layers: Layer[];
  canvases: Map<string, HTMLCanvasElement>;
  w: number;
  h: number;
}

// Results of the expensive steps, one per layer. A key describes everything the result depends on.
const partsCache = new Map<string, { key: string; parts: Parts }>();
const groupCache = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
const adjustedCache = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
let drawings = 0;

/** Changes whenever the look of the layer or of anything inside it changes. */
function signature(s: Scene, layer: Layer): string {
  const { mask, name: _name, text: _text, locked: _locked, collapsed: _collapsed, ...look } = layer;
  return JSON.stringify([
    look, versionOf(s.canvases.get(layer.id)), mask?.enabled ? versionOf(mask.canvas) : 0, s.hide === layer.id,
    s.preview?.layerIds.includes(layer.id) ? s.preview.matrix.toString() : '',
    layer.type === 'group' ? childrenOf(s.layers, layer.id).map(l => signature(s, l)) : '',
  ]);
}

/** The group's layers blend with those below as if there were no group. Styles need the group as one picture. */
function passesThrough(layer: Layer): boolean {
  return layer.type === 'group' && layer.blendMode === 'Pass Through' && !needsParts({ ...layer, mask: undefined });
}

/** Draws something and then takes it back as far as opacity and mask demand. */
function partly(ctx: CanvasRenderingContext2D, opacity: number, mask: HTMLCanvasElement | undefined, paint: () => void) {
  if (opacity >= 1 && !mask) { paint(); return; }
  const before = cloneCanvas(ctx.canvas);
  paint();
  const share = makeCanvas(before.width, before.height), k = share.getContext('2d')!;
  k.globalAlpha = opacity;
  if (mask) k.drawImage(mask, 0, 0); else k.fillRect(0, 0, share.width, share.height);
  draw(ctx, share, 0, 0, 'destination-in', 1);
  draw(before.getContext('2d')!, share, 0, 0, 'destination-out', 1);
  draw(ctx, before, 0, 0, 'lighter', 1);
}

function partsOf(s: Scene, layer: Layer): Parts | null {
  const { w, h } = s;
  const fast = !!s.fast;
  let source: HTMLCanvasElement | undefined;
  let x = layer.x, y = layer.y;
  const preview = s.preview?.layerIds.includes(layer.id) ? s.preview : null;
  if (layer.type === 'group') {
    const children = childrenOf(s.layers, layer.id);
    const key = JSON.stringify([w, h, fast, children.map(l => signature(s, l))]);
    let cached = groupCache.get(layer.id);
    if (cached?.key !== key) {
      cached = { key, canvas: makeCanvas(w, h) };
      drawSiblings(s, cached.canvas.getContext('2d')!, children, `inside ${w}x${h}`);
      groupCache.set(layer.id, cached);
    }
    source = cached.canvas;
    x = 0; y = 0;
  } else {
    source = s.canvases.get(layer.id);
    if (source && preview) {
      source = transformed(source, preview.matrix, x, y, w, h);
      x = 0; y = 0;
    }
  }
  if (!source) return null;
  if (!needsParts(layer)) return { under: [], main: source, x, y, over: [] };
  if (preview && layer.mask?.canvas) layer = { ...layer, mask: { ...layer.mask, canvas: transformed(layer.mask.canvas, preview.matrix, 0, 0, w, h) } };

  const mask = layer.mask?.enabled ? layer.mask.canvas : undefined;
  const key = JSON.stringify([versionOf(source), versionOf(mask), x, y, w, h, fast, layer.cornerRadius, layer.fill, layer.adjustments, layer.styles]);
  const cached = partsCache.get(layer.id);
  if (cached?.key === key) return cached.parts;
  const parts = buildParts(layer, source, x, y, w, h, fast);
  partsCache.set(layer.id, { key, parts });
  return parts;
}

function draw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, x: number, y: number, operation: GlobalCompositeOperation, opacity: number) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = operation;
  ctx.drawImage(canvas, x, y);
  ctx.restore();
}

/** Changes what is already on the canvas. `below` names that content. */
function drawAdjustment(s: Scene, ctx: CanvasRenderingContext2D, layer: Layer, below: string) {
  if (!hasAdjustments(layer.adjustments)) return;
  const { w, h } = s;
  const key = JSON.stringify([below, w, h, !!s.fast, layer.adjustments]);
  let cached = adjustedCache.get(layer.id);
  if (cached?.key !== key) {
    const canvas = makeCanvas(w, h);
    canvas.getContext('2d')!.drawImage(ctx.canvas, 0, 0);
    // Opaque, so that see-through pixels are changed completely and not just as much as they are visible.
    adjustCanvas(canvas, layer.adjustments, { fast: s.fast, opaque: true });
    cached = { key, canvas };
    adjustedCache.set(layer.id, cached);
  }
  let changed = cached.canvas;
  if (layer.mask?.enabled && layer.mask.canvas) {
    changed = cloneCanvas(changed);
    draw(changed.getContext('2d')!, layer.mask.canvas, 0, 0, 'destination-in', 1);
  }
  const alpha = layer.opacity / 100;
  if (layer.blendMode === 'Normal') { draw(ctx, changed, 0, 0, 'source-atop', alpha); return; }
  // Other blend modes would also fill the transparent places, so the original shape is cut out again.
  const mixed = makeCanvas(w, h);
  const m = mixed.getContext('2d')!;
  m.drawImage(ctx.canvas, 0, 0);
  blend(m, changed, 0, 0, layer.blendMode, alpha);
  draw(m, ctx.canvas as HTMLCanvasElement, 0, 0, 'destination-in', 1);
  draw(ctx, mixed, 0, 0, 'copy', 1);
}

function drawSiblings(s: Scene, ctx: CanvasRenderingContext2D, items: Layer[], below: string) {
  for (let i = 0; i < items.length; i++) {
    const layer = items[i];
    const clipped: Layer[] = [];
    if (layer.type !== 'adjustment') while (items[i + 1]?.clipped) clipped.push(items[++i]);
    if (!layer.visible || layer.opacity <= 0 || s.hide === layer.id) continue;
    const alpha = layer.opacity / 100;

    if (layer.type === 'adjustment') {
      drawAdjustment(s, ctx, layer, below);
    } else if (passesThrough(layer) && clipped.length === 0) {
      let mask = layer.mask?.enabled ? layer.mask.canvas : undefined;
      if (mask && s.preview?.layerIds.includes(layer.id)) mask = transformed(mask, s.preview.matrix, 0, 0, s.w, s.h);
      const from = below;
      partly(ctx, alpha, mask, () => drawSiblings(s, ctx, childrenOf(s.layers, layer.id), from));
    } else {
      const parts = partsOf(s, layer);
      if (parts) {
        let { main, x, y } = parts;
        if (clipped.length > 0) {
          const shape = makeCanvas(s.w, s.h);
          shape.getContext('2d')!.drawImage(main, x, y);
          const stack = cloneCanvas(shape);
          const stackCtx = stack.getContext('2d')!;
          drawSiblings(s, stackCtx, clipped.map(l => ({ ...l, clipped: false })), `on ${signature(s, layer)}`);
          draw(stackCtx, shape, 0, 0, 'destination-in', 1);
          main = stack; x = 0; y = 0;
        }
        const paint = (opacity: number) => {
          for (const piece of parts.under) blend(ctx, piece.canvas, 0, 0, piece.mode, piece.opacity);
          blend(ctx, main, x, y, layer.blendMode, opacity);
          for (const piece of parts.over) blend(ctx, piece.canvas, 0, 0, piece.mode, piece.opacity);
        };
        if (parts.under.length + parts.over.length === 0) paint(alpha);
        else partly(ctx, alpha, undefined, () => paint(1));
      }
    }
    below += signature(s, layer) + clipped.map(l => signature(s, l)).join();
  }
}

/** Draws the visible layers, bottom to top, onto the context without clearing it. */
export function drawLayers(
  ctx: CanvasRenderingContext2D, layers: Layer[], canvases: Map<string, HTMLCanvasElement>, w: number, h: number, options: DrawOptions = {},
): void {
  const ids = new Set(layers.map(l => l.id));
  for (const cache of [partsCache, groupCache, adjustedCache]) for (const id of cache.keys()) if (!ids.has(id)) cache.delete(id);
  // When only some layers are drawn, those whose group is missing count as outermost.
  const roots = layers.filter(l => l.parent === undefined || !ids.has(l.parent));
  drawSiblings({ ...options, layers, canvases, w, h }, ctx, roots, options.base ?? `drawing ${++drawings}`);
}
