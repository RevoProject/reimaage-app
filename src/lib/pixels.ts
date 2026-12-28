/**
 * Pixel operations on raw RGBA data. No DOM access, so the same code runs in the
 * page, in the worker and in unit tests.
 */
import { applyPhotoshop } from './photoshopColor';
import type { Adjustments } from '../types/editor';

export type FilterName = 'gaussian' | 'unsharp' | 'clarity' | 'noise' | 'twirl' | 'pixelate' | 'remove-background' | 'sepia' | 'vintage';
export type FilterParams = Record<string, number>;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const defaultAdjustments = (): Adjustments => ({
  brightness: 0, contrast: 0, saturation: 0, exposure: 0, grayscale: false, invert: false, hue: 0, lightness: 0,
});

/** Smooth curve through the points that never overshoots them (monotone cubic). Returns a 0..1 function. */
export function curveFunction(input: { x: number; y: number }[]): (x: number) => number {
  const pts = [...input].sort((a, b) => a.x - b.x).filter((p, i, all) => i === 0 || p.x - all[i - 1].x > 1e-6);
  const n = pts.length;
  if (n === 0) return x => x;
  if (n === 1) return () => pts[0].y;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) slope.push((pts[i + 1].y - pts[i].y) / (pts[i + 1].x - pts[i].x));
  const tangent = pts.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  return x => {
    if (x <= pts[0].x) return pts[0].y;
    if (x >= pts[n - 1].x) return pts[n - 1].y;
    let i = 0;
    while (x > pts[i + 1].x) i++;
    const h = pts[i + 1].x - pts[i].x;
    const t = (x - pts[i].x) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i].y + (t3 - 2 * t2 + t) * h * tangent[i]
      + (-2 * t3 + 3 * t2) * pts[i + 1].y + (t3 - t2) * h * tangent[i + 1];
  };
}

function toneFunction(adj: Adjustments, channel: 'red' | 'green' | 'blue'): (v: number) => number {
  const gain = 2 ** Math.max(-5, Math.min(5, adj.exposure ?? 0)) * (1 + (adj.brightness ?? 0) / 100);
  const contrast = 1 + (adj.contrast ?? 0) / 100;
  const curve = adj.curves && adj.curves.points.length > 1 ? curveFunction(adj.curves.points) : null;
  const shift = (adj.colorBalance?.[channel] ?? 0) / 100;
  let levels: ((v: number) => number) | null = null;
  if (adj.levels) {
    const black = adj.levels.inputBlack / 255;
    const range = Math.max(1 / 255, adj.levels.inputWhite / 255 - black);
    // The midtone slider is relative to the black..white range; its centre (128) changes nothing.
    const gamma = Math.log(0.5) / Math.log(Math.max(1, adj.levels.inputMid) / 256);
    levels = v => clamp01((v - black) / range) ** gamma;
  }
  return v => {
    v = clamp01(v * gain);
    v = clamp01((v - 0.5) * contrast + 0.5);
    if (levels) v = levels(v);
    if (curve) v = clamp01(curve(v));
    // Strongest in the midtones, so black and white stay neutral.
    if (shift) v = clamp01(v + shift * 0.5 * (1 - Math.abs(2 * v - 1)));
    return v;
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hasAdjustments(adj: Adjustments | undefined): adj is Adjustments {
  if (!adj) return false;
  return !!(adj.exact || adj.brightness || adj.contrast || adj.saturation || adj.exposure || adj.grayscale || adj.invert || adj.hue ||
    adj.lightness || adj.levels || adj.curves || adj.vibrance || adj.bw || adj.channelMixer || adj.photoFilter?.density ||
    adj.colorBalance?.red || adj.colorBalance?.green || adj.colorBalance?.blue);
}

/** Hue and saturation as a 3x3 matrix by rows; 1 means unchanged. */
export function colorMatrix(degrees: number, saturation: number): number[] {
  const hue = (degrees * Math.PI) / 180, cos = Math.cos(hue), sin = Math.sin(hue);
  // Rotation around the grey axis that keeps luminance (same matrix as CSS hue-rotate).
  const h = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.140, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  const k = saturation / 100, gray = [0.2126, 0.7152, 0.0722];
  if (!k) return h;
  const mixed = [0, 1, 2].map(c => gray[0] * h[c] + gray[1] * h[3 + c] + gray[2] * h[6 + c]);
  return h.map((v, i) => v * (1 + k) - mixed[i % 3] * k);
}

/** Applies the non-destructive adjustments in place. */
export function applyAdjustments(d: Uint8ClampedArray, adj: Adjustments): void {
  if (adj.exact) { applyPhotoshop(d, adj.exact); return; }
  const lut = (['red', 'green', 'blue'] as const).map(channel => {
    const f = toneFunction(adj, channel);
    return Float32Array.from({ length: 256 }, (_, i) => f(i / 255) * 255);
  });

  const hue = adj.hue ?? 0;
  const hm = colorMatrix(hue, 0);
  const sat = 1 + (adj.saturation ?? 0) / 100;
  const light = (adj.lightness ?? 0) / 100;
  const vib = (adj.vibrance ?? 0) / 100;
  const mix = adj.channelMixer?.length === 9 ? adj.channelMixer.map(v => v / 100) : null;
  const bw = adj.bw ? [adj.bw.red / 100, adj.bw.green / 100, adj.bw.blue / 100] : adj.grayscale ? [0.299, 0.587, 0.114] : null;
  const density = (adj.photoFilter?.density ?? 0) / 100;
  const tint = density ? hexToRgb(adj.photoFilter!.color) : null;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = lut[0][d[i]], g = lut[1][d[i + 1]], b = lut[2][d[i + 2]];
    if (hue) {
      const r2 = hm[0] * r + hm[1] * g + hm[2] * b;
      const g2 = hm[3] * r + hm[4] * g + hm[5] * b;
      b = hm[6] * r + hm[7] * g + hm[8] * b;
      r = r2; g = g2;
    }
    if (sat !== 1 || vib) {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      let k = sat;
      if (vib) {
        // Muted colours change the most, saturated ones stay protected.
        const max = Math.max(r, g, b);
        const s = max > 0 ? (max - Math.min(r, g, b)) / max : 0;
        k *= 1 + vib * (1 - s);
      }
      r = l + (r - l) * k; g = l + (g - l) * k; b = l + (b - l) * k;
    }
    if (light > 0) { r += (255 - r) * light; g += (255 - g) * light; b += (255 - b) * light; }
    else if (light < 0) { r *= 1 + light; g *= 1 + light; b *= 1 + light; }
    if (mix) {
      const r2 = mix[0] * r + mix[1] * g + mix[2] * b;
      const g2 = mix[3] * r + mix[4] * g + mix[5] * b;
      b = mix[6] * r + mix[7] * g + mix[8] * b;
      r = r2; g = g2;
    }
    if (bw) r = g = b = bw[0] * r + bw[1] * g + bw[2] * b;
    if (tint) {
      r = r * (1 - density) + (r * tint[0] / 255) * density;
      g = g * (1 - density) + (g * tint[1] / 255) * density;
      b = b * (1 - density) + (b * tint[2] / 255) * density;
    }
    if (adj.invert) { r = 255 - r; g = 255 - g; b = 255 - b; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}

/** Gaussian blur as three box blurs. Cost does not depend on the radius. Colours are weighted by alpha. */
export function gaussianBlur(src: Uint8ClampedArray, w: number, h: number, sigma: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  if (sigma <= 0) { out.set(src); return out; }
  let a = new Float32Array(src.length), b = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const k = src[i + 3] / 255;
    a[i] = src[i] * k; a[i + 1] = src[i + 1] * k; a[i + 2] = src[i + 2] * k; a[i + 3] = src[i + 3];
  }
  // Fractional box radius, so that small sigmas (below one pixel) still change smoothly.
  const radius = (Math.sqrt(4 * sigma * sigma + 1) - 1) / 2;
  for (let pass = 0; pass < 3; pass++) {
    boxLines(a, b, w, h, 4, w * 4, radius); [a, b] = [b, a];
    boxLines(a, b, h, w, w * 4, 4, radius); [a, b] = [b, a];
  }
  for (let i = 0; i < out.length; i += 4) {
    const k = a[i + 3] > 0 ? 255 / a[i + 3] : 0;
    out[i] = a[i] * k; out[i + 1] = a[i + 1] * k; out[i + 2] = a[i + 2] * k; out[i + 3] = a[i + 3];
  }
  return out;
}

function boxLines(src: Float32Array, dst: Float32Array, length: number, lines: number, step: number, lineStep: number, radius: number) {
  const r = Math.floor(radius), frac = radius - r, norm = 1 / (2 * radius + 1), last = length - 1;
  for (let line = 0; line < lines; line++) {
    for (let c = 0; c < 4; c++) {
      const base = line * lineStep + c;
      const at = (i: number) => src[base + (i < 0 ? 0 : i > last ? last : i) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        dst[base + i * step] = (sum + frac * (at(i - r - 1) + at(i + r + 1))) * norm;
        sum += at(i + r + 1) - at(i - r);
      }
    }
  }
}

export function unsharpMask(src: Uint8ClampedArray, w: number, h: number, amount: number, radius: number, threshold: number): Uint8ClampedArray {
  const blurred = gaussianBlur(src, w, h, radius);
  const out = new Uint8ClampedArray(src);
  const k = amount / 100;
  for (let i = 0; i < src.length; i++) {
    if ((i & 3) === 3) continue;
    const diff = src[i] - blurred[i];
    if (Math.abs(diff) >= threshold) out[i] = src[i] + diff * k;
  }
  return out;
}

/** Edge-preserving smoothing: averages only the neighbours that look alike. */
export function reduceNoise(src: Uint8ClampedArray, w: number, h: number, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const limit = strength * 0.9;
  if (limit <= 0) return out;
  const r = strength > 50 ? 3 : 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] === 0) continue;
      let sr = 0, sg = 0, sb = 0, sw = 0;
      for (let ny = Math.max(0, y - r); ny <= Math.min(h - 1, y + r); ny++) {
        for (let nx = Math.max(0, x - r); nx <= Math.min(w - 1, x + r); nx++) {
          const j = (ny * w + nx) * 4;
          const diff = Math.abs(src[j] - src[i]) + Math.abs(src[j + 1] - src[i + 1]) + Math.abs(src[j + 2] - src[i + 2]);
          if (diff >= limit * 3 || src[j + 3] === 0) continue;
          const weight = 1 - diff / (limit * 3);
          sr += src[j] * weight; sg += src[j + 1] * weight; sb += src[j + 2] * weight; sw += weight;
        }
      }
      out[i] = sr / sw; out[i + 1] = sg / sw; out[i + 2] = sb / sw;
    }
  }
  return out;
}

export function pixelate(src: Uint8ClampedArray, w: number, h: number, size: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  for (let by = 0; by < h; by += size) {
    for (let bx = 0; bx < w; bx += size) {
      const ex = Math.min(w, bx + size), ey = Math.min(h, by + size);
      let r = 0, g = 0, b = 0, a = 0;
      for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
        const i = (y * w + x) * 4, k = src[i + 3];
        r += src[i] * k; g += src[i + 1] * k; b += src[i + 2] * k; a += k;
      }
      const count = (ex - bx) * (ey - by);
      for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
        const i = (y * w + x) * 4;
        out[i] = a ? r / a : 0; out[i + 1] = a ? g / a : 0; out[i + 2] = a ? b / a : 0; out[i + 3] = a / count;
      }
    }
  }
  return out;
}

export function twirl(src: Uint8ClampedArray, w: number, h: number, degrees: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const cx = (w - 1) / 2, cy = (h - 1) / 2, radius = Math.min(w, h) / 2, max = (degrees * Math.PI) / 180;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy, dist = Math.hypot(dx, dy);
      if (dist >= radius) continue;
      const angle = max * (1 - dist / radius) ** 2;
      const c = Math.cos(angle), s = Math.sin(angle);
      const sx = cx + dx * c - dy * s, sy = cy + dx * s + dy * c;
      const x0 = Math.max(0, Math.min(w - 1, Math.floor(sx))), y0 = Math.max(0, Math.min(h - 1, Math.floor(sy)));
      const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
      const fx = clamp01(sx - x0), fy = clamp01(sy - y0);
      const o = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) {
        out[o + k] = (src[(y0 * w + x0) * 4 + k] * (1 - fx) + src[(y0 * w + x1) * 4 + k] * fx) * (1 - fy)
          + (src[(y1 * w + x0) * 4 + k] * (1 - fx) + src[(y1 * w + x1) * 4 + k] * fx) * fy;
      }
    }
  }
  return out;
}

/**
 * Selects the area connected to the given start pixels whose colour is within the tolerance
 * of the start colour. Returns one byte per pixel (0 or 255).
 */
export function floodFill(d: Uint8ClampedArray, w: number, h: number, starts: number[], tolerance: number): Uint8Array {
  const selected = new Uint8Array(w * h);
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  for (const start of starts) {
    if (seen[start]) continue;
    const s = start * 4;
    const sr = d[s], sg = d[s + 1], sb = d[s + 2], sa = d[s + 3];
    let head = 0, tail = 0;
    queue[tail++] = start;
    const rejected: number[] = [];
    seen[start] = 1;
    while (head < tail) {
      const p = queue[head++], i = p * 4;
      if (Math.abs(d[i] - sr) > tolerance || Math.abs(d[i + 1] - sg) > tolerance ||
          Math.abs(d[i + 2] - sb) > tolerance || Math.abs(d[i + 3] - sa) > tolerance) { rejected.push(p); continue; }
      selected[p] = 255;
      const x = p % w;
      if (x > 0 && !seen[p - 1]) { seen[p - 1] = 1; queue[tail++] = p - 1; }
      if (x < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; queue[tail++] = p + 1; }
      if (p >= w && !seen[p - w]) { seen[p - w] = 1; queue[tail++] = p - w; }
      if (p < w * (h - 1) && !seen[p + w]) { seen[p + w] = 1; queue[tail++] = p + w; }
    }
    // Another start colour may still accept the pixels this one refused.
    for (const p of rejected) seen[p] = 0;
  }
  return selected;
}

/** Selects every pixel of a similar colour, wherever it is. */
export function similarPixels(d: Uint8ClampedArray, w: number, h: number, start: number, tolerance: number): Uint8Array {
  const selected = new Uint8Array(w * h);
  const s = start * 4;
  for (let p = 0, i = 0; p < selected.length; p++, i += 4) {
    if (Math.abs(d[i] - d[s]) <= tolerance && Math.abs(d[i + 1] - d[s + 1]) <= tolerance &&
        Math.abs(d[i + 2] - d[s + 2]) <= tolerance && Math.abs(d[i + 3] - d[s + 3]) <= tolerance) selected[p] = 255;
  }
  return selected;
}

/**
 * Healing brush: keeps the texture of the source but takes colour and light from the surroundings of the
 * painted place. The difference between both is known around the painted area and is spread smoothly across it.
 * `mask` holds one byte per pixel, above 0 where the brush painted. All pictures have the same size.
 */
export function heal(target: Uint8ClampedArray, source: Uint8ClampedArray, mask: Uint8Array, w: number, h: number): Uint8ClampedArray {
  const n = w * h;
  const diff = new Float32Array(n * 3);
  const known = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    if (mask[p] || !target[p * 4 + 3] || !source[p * 4 + 3]) continue;
    known[p] = 1;
    for (let c = 0; c < 3; c++) diff[p * 3 + c] = target[p * 4 + c] - source[p * 4 + c];
  }
  spread(diff, known, w, h);
  const out = new Uint8ClampedArray(source);
  for (let p = 0; p < n; p++) for (let c = 0; c < 3; c++) out[p * 4 + c] = source[p * 4 + c] + diff[p * 3 + c];
  return out;
}

/** Fills the unknown values (weight 0) from the known ones: first on a half-size picture, then refined at full size. */
function spread(values: Float32Array, known: Float32Array, w: number, h: number): void {
  if (!known.includes(0) || !known.some(k => k > 0)) return;
  if (w > 1 || h > 1) {
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    const small = new Float32Array(hw * hh * 3), weight = new Float32Array(hw * hh);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, q = (y >> 1) * hw + (x >> 1);
      if (!known[p]) continue;
      weight[q]++;
      for (let c = 0; c < 3; c++) small[q * 3 + c] += values[p * 3 + c];
    }
    for (let q = 0; q < weight.length; q++) if (weight[q]) for (let c = 0; c < 3; c++) small[q * 3 + c] /= weight[q];
    spread(small, weight, hw, hh);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!known[p]) for (let c = 0; c < 3; c++) values[p * 3 + c] = small[((y >> 1) * hw + (x >> 1)) * 3 + c];
    }
  }
  for (let round = 0; round < 24; round++) {
    // Every unknown value moves to the average of its neighbours.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (known[p]) continue;
      const l = x > 0 ? p - 1 : p, r = x < w - 1 ? p + 1 : p, t = y > 0 ? p - w : p, b = y < h - 1 ? p + w : p;
      for (let c = 0; c < 3; c++) values[p * 3 + c] = (values[l * 3 + c] + values[r * 3 + c] + values[t * 3 + c] + values[b * 3 + c]) / 4;
    }
  }
}

export function sepia(src: Uint8ClampedArray, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const k = strength / 100;
  for (let i = 0; i < src.length; i += 4) {
    const [r, g, b] = [src[i], src[i + 1], src[i + 2]];
    out[i] = r + (Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b) - r) * k;
    out[i + 1] = g + (Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b) - g) * k;
    out[i + 2] = b + (Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b) - b) * k;
  }
  return out;
}

/** Old print: faded blacks, weaker colours, warm light and darker corners. */
export function vintage(src: Uint8ClampedArray, w: number, h: number, strength: number, vignette: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const k = strength / 100, v = vignette / 100;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const l = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
      const d = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / h - 0.5) / Math.SQRT1_2;
      const shade = 1 - v * 0.8 * d ** 3;
      for (let c = 0; c < 3; c++) {
        const faded = [38, 26, 30][c] + (l + (src[i + c] - l) * 0.65) * [0.86, 0.8, 0.66][c];
        out[i + c] = (src[i + c] + (faded - src[i + c]) * k) * shade;
      }
    }
  }
  return out;
}

/** Clears the plain area around the subject, starting from the four corners. */
export function removeBackground(src: Uint8ClampedArray, w: number, h: number, tolerance: number): Uint8ClampedArray {
  const background = floodFill(src, w, h, [0, w - 1, w * (h - 1), w * h - 1], tolerance);
  const out = new Uint8ClampedArray(src);
  for (let p = 0; p < background.length; p++) if (background[p]) out[p * 4 + 3] = 0;
  return out;
}

export function runFilter(name: FilterName, d: Uint8ClampedArray, w: number, h: number, p: FilterParams): Uint8ClampedArray {
  switch (name) {
    case 'gaussian': return gaussianBlur(d, w, h, p.radius);
    case 'unsharp': return unsharpMask(d, w, h, p.amount, p.radius, p.threshold);
    // Local contrast: the same idea as sharpening, but with a radius that follows the image size.
    case 'clarity': return unsharpMask(d, w, h, p.amount * 0.6, Math.max(8, Math.min(w, h) / 40), 0);
    case 'noise': return reduceNoise(d, w, h, p.strength);
    case 'twirl': return twirl(d, w, h, p.angle);
    case 'pixelate': return pixelate(d, w, h, Math.max(1, Math.round(p.size)));
    case 'sepia': return sepia(d, p.strength);
    case 'vintage': return vintage(d, w, h, p.strength, p.vignette);
    case 'remove-background': return removeBackground(d, w, h, p.tolerance);
  }
}
