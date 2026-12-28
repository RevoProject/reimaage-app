/** Draws what PSD files describe without pixels: shapes, colour, gradient and pattern fills, vector masks. */
import type { EffectSolidGradient, InterpolationMethod, BezierPath, LayerMaskData, LayerVectorMask, PatternInfo, Layer as PsdLayer, VectorContent } from 'ag-psd';
import type { Bounds, GradientStop, LayerMask } from '../types/editor';
import { blurredShape, makeCanvas } from '../lib/rendering/composite';
import { fillGradient } from '../lib/rendering/effects';
import { gradientAt, psdColor } from '../lib/photoshopColor';

const css = ([r, g, b]: number[], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;

function trace(paths: BezierPath[]): Path2D {
  const p = new Path2D();
  for (const { knots, open } of paths) {
    if (knots.length === 0) continue;
    p.moveTo(knots[0].points[2], knots[0].points[3]);
    for (let i = 1; i <= knots.length - (open ? 1 : 0); i++) {
      const from = knots[i - 1].points, to = knots[i % knots.length].points;
      p.bezierCurveTo(from[4], from[5], to[0], to[1], to[2], to[3]);
    }
    if (!open) p.closePath();
  }
  return p;
}

/** Opaque where the path covers the document. `pad` adds a margin on every side. */
function fillPath(mask: LayerVectorMask, w: number, h: number, pad = 0): HTMLCanvasElement {
  const c = makeCanvas(w + pad * 2, h + pad * 2);
  const ctx = c.getContext('2d')!;
  // Subpaths without an operation belong to the shape before them.
  const shapes: { operation: BezierPath['operation']; paths: BezierPath[] }[] = [];
  for (const path of mask.paths) {
    if (path.operation || shapes.length === 0) shapes.push({ operation: path.operation ?? 'combine', paths: [path] });
    else shapes[shapes.length - 1].paths.push(path);
  }
  if (shapes.length === 0 || shapes[0].operation === 'subtract' || shapes[0].operation === 'intersect') ctx.fillRect(0, 0, c.width, c.height);
  const operations = { combine: 'source-over', subtract: 'destination-out', intersect: 'destination-in', exclude: 'xor' } as const;
  for (const { operation, paths } of shapes) {
    const layer = makeCanvas(c.width, c.height), l = layer.getContext('2d')!;
    l.translate(pad, pad);
    l.fill(trace(paths), paths[0].fillRule === 'non-zero' ? 'nonzero' : 'evenodd');
    ctx.globalCompositeOperation = operations[operation ?? 'combine'];
    ctx.drawImage(layer, 0, 0);
  }
  if (mask.invert) {
    ctx.globalCompositeOperation = 'source-out';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/** PSD masks use brightness, ours transparency. In the margin the outermost pixels continue. */
function fillPixels(mask: LayerMaskData, w: number, h: number, pad: number): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = mask.defaultColor ? '#ffffff' : '#000000';
  ctx.fillRect(0, 0, w, h);
  if (mask.canvas) ctx.drawImage(mask.canvas, mask.left ?? 0, mask.top ?? 0);
  const image = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < image.data.length; i += 4) { image.data[i + 3] = image.data[i]; image.data.fill(0, i, i + 3); }
  ctx.putImageData(image, 0, 0);
  if (!pad) return c;
  const out = makeCanvas(w + pad * 2, h + pad * 2), o = out.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  const columns = [[0, 1, 0, pad], [0, w, pad, w], [w - 1, 1, pad + w, pad]], rows = [[0, 1, 0, pad], [0, h, pad, h], [h - 1, 1, pad + h, pad]];
  for (const [sx, sw, dx, dw] of columns) for (const [sy, sh, dy, dh] of rows) o.drawImage(c, sx, sy, sw, sh, dx, dy, dw, dh);
  return out;
}

/** Applies Feather and Density from the Properties panel and removes the margin. */
function finish(src: HTMLCanvasElement, w: number, h: number, pad: number, feather: number, density: number): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(feather > 0 ? blurredShape(src, '#000000', feather * 2) : src, -pad, -pad);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.globalAlpha = 1 - density;
  ctx.fillRect(0, 0, w, h);
  return c;
}

const margin = (feather: number) => (feather > 0 ? Math.min(1500, Math.ceil(feather * 3)) : 0);

/** The layer's masks as one. A vector mask that is part of a shape is left to drawFill(). */
export function readMask(node: PsdLayer, w: number, h: number): LayerMask | undefined {
  const { mask, vectorMask } = node;
  // Files with both kinds keep the painted mask in realMask and a rendering of both in mask.
  const painted = node.realMask ?? (mask?.fromVectorData && vectorMask ? undefined : mask);
  const parts: { canvas: HTMLCanvasElement; enabled: boolean }[] = [];
  if (painted && (painted.canvas || painted.defaultColor === 0)) {
    const feather = mask?.userMaskFeather ?? 0, pad = margin(feather);
    parts.push({ canvas: finish(fillPixels(painted, w, h, pad), w, h, pad, feather, mask?.userMaskDensity ?? 1), enabled: !painted.disabled });
  }
  if (vectorMask && !node.vectorFill) {
    const feather = mask?.vectorMaskFeather ?? 0, pad = margin(feather);
    parts.push({ canvas: finish(fillPath(vectorMask, w, h, pad), w, h, pad, feather, mask?.vectorMaskDensity ?? 1), enabled: !vectorMask.disable });
  }
  const used = parts.filter(p => p.enabled);
  if (used.length === 0) return parts[0];
  if (used.length === 2) {
    const ctx = used[0].canvas.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = 1;
    ctx.drawImage(used[1].canvas, 0, 0);
  }
  return used[0];
}

export function pathBounds(mask: LayerVectorMask | undefined): Bounds | null {
  const points = mask?.paths.flatMap(p => p.knots.map(k => k.points)) ?? [];
  if (points.length === 0) return null;
  const xs = points.map(p => p[2]), ys = points.map(p => p[3]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Plain stops for a gradient whose colours may change unevenly between its own stops. */
export function gradientStops(g: EffectSolidGradient & { interpolationMethod?: InterpolationMethod }): GradientStop[] {
  const at = gradientAt(g.colorStops, g.opacityStops, g.interpolationMethod, g.smoothness);
  // Each stop twice, just before and after, so that hard edges stay hard.
  const steps = new Set([0, 1]);
  for (const s of [...g.colorStops, ...g.opacityStops]) for (const e of [-1e-4, 1e-4]) steps.add(Math.min(1, Math.max(0, s.location + e)));
  const even = !g.smoothness && (g.interpolationMethod ?? 'classic') === 'classic' && [...g.colorStops, ...g.opacityStops].every(s => (s.midpoint ?? 0.5) === 0.5);
  if (!even) for (let i = 1; i < 64; i++) steps.add(i / 64);
  return [...steps].sort((a, b) => a - b).map(t => {
    const { color, opacity } = at(t);
    return { at: t, color: '#' + color.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), opacity };
  });
}

/** A canvas filled with a colour, gradient or pattern; null when it cannot be drawn. */
export function drawContent(content: VectorContent, w: number, h: number, box: Bounds, patterns: PatternInfo[], lost: Set<string>): HTMLCanvasElement | null {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  if (content.type === 'color') {
    ctx.fillStyle = css(psdColor(content.color));
  } else if (content.type === 'solid') {
    if (content.style === 'shape burst') { lost.add('shape burst gradients'); return null; }
    const area = content.align === false ? { x: 0, y: 0, width: w, height: h } : box;
    fillGradient(c, {
      stops: gradientStops(content), style: content.style ?? 'linear', angle: content.angle ?? 0, scale: (content.scale ?? 1) * 100, reverse: !!content.reverse, offset: content.offset,
    }, area);
    return c;
  } else if (content.type === 'pattern') {
    const pattern = patterns.find(p => p.id === content.id);
    if (!pattern) { lost.add('pattern fills'); return null; }
    const tile = makeCanvas(pattern.bounds.w, pattern.bounds.h);
    tile.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pattern.data), pattern.bounds.w, pattern.bounds.h), 0, 0);
    const style = ctx.createPattern(tile, 'repeat')!;
    const scale = content.scale ?? 1, linked = content.align !== false;
    style.setTransform(new DOMMatrix()
      .translate((content.phase?.x ?? 0) + (linked ? box.x : 0), (content.phase?.y ?? 0) + (linked ? box.y : 0))
      .rotate(-(content.angle ?? 0)).scale(scale));
    ctx.fillStyle = style;
  } else {
    lost.add('noise gradients');
    return null;
  }
  ctx.fillRect(0, 0, w, h);
  return c;
}

/** Pixels of a fill layer or a shape, as large as the document. */
export function drawFill(node: PsdLayer, w: number, h: number, patterns: PatternInfo[], lost: Set<string>): HTMLCanvasElement | null {
  const { vectorFill, vectorStroke: line } = node;
  const shape = node.vectorMask?.disable ? undefined : node.vectorMask;
  const box = pathBounds(shape) ?? { x: 0, y: 0, width: w, height: h };
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  const feather = node.mask?.vectorMaskFeather ?? 0, pad = margin(feather);
  const outline = shape && finish(fillPath(shape, w, h, pad), w, h, pad, feather, node.mask?.vectorMaskDensity ?? 1);
  if (vectorFill && line?.fillEnabled !== false) {
    const filled = drawContent(vectorFill, w, h, box, patterns, lost);
    if (!filled) return null;
    ctx.drawImage(filled, 0, 0);
    if (outline) {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(outline, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  if (line?.strokeEnabled && shape) {
    const toPixels = line.lineWidth?.units === 'Points' ? (line.resolution ?? 72) / 72 : 1;
    const size = (line.lineWidth?.value ?? 1) * toPixels, align = line.lineAlignment ?? 'center';
    const stroke = makeCanvas(w, h), s = stroke.getContext('2d')!;
    s.lineWidth = align === 'center' ? size : size * 2;
    s.lineCap = line.lineCapType ?? 'butt';
    s.lineJoin = line.lineJoinType ?? 'miter';
    s.miterLimit = line.miterLimit ?? 100;
    s.setLineDash((line.lineDashSet ?? []).map(d => d.value * size));
    s.lineDashOffset = (line.lineDashOffset?.value ?? 0) * toPixels;
    s.stroke(trace(shape.paths));
    if (align !== 'center') {
      s.globalCompositeOperation = align === 'inside' ? 'destination-in' : 'destination-out';
      s.drawImage(fillPath(shape, w, h), 0, 0);
    }
    const color = drawContent(line.content ?? { type: 'color', color: { r: 0, g: 0, b: 0 } }, w, h, box, patterns, lost);
    if (color) {
      s.globalCompositeOperation = 'source-in';
      s.drawImage(color, 0, 0);
      ctx.globalAlpha = line.opacity ?? 1;
      ctx.drawImage(stroke, 0, 0);
    }
  }
  return c;
}
