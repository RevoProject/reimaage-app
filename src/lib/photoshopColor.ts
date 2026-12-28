/**
 * Photoshop's own colour calculations, so that adjustment layers from PSD files look the way they were made.
 * The formulas follow published measurements of Photoshop, above all those of psd-tools (MIT licence).
 */
import type { AdjustmentLayer, Color, ColorStop, InterpolationMethod, OpacityStop } from 'ag-psd';

type Rgb = [number, number, number];
type Tone = (v: number) => number;
/** Changes a colour in place; the channels go from 0 to 1. */
export type ColorChange = (c: Rgb) => void;

const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
const lum = (c: Rgb) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

/** Any colour from a PSD file, 0..255 per channel. */
export function psdColor(c: Color | undefined, fallback: Rgb = [0, 0, 0]): Rgb {
  if (!c) return fallback;
  if ('r' in c) return [c.r, c.g, c.b];
  if ('fr' in c) return [c.fr * 255, c.fg * 255, c.fb * 255];
  if ('h' in c) {
    // The library stores hue, saturation and brightness as 0..1.
    const f = (n: number) => { const k = (n + c.h * 6) % 6; return 255 * c.b * (1 - c.s * Math.max(0, Math.min(k, 4 - k, 1))); };
    return [f(5), f(3), f(1)];
  }
  if ('c' in c) return [c.c, c.m, c.y].map(v => ((255 - v) * (255 - c.k)) / 255) as Rgb;
  if ('l' in c) return labToRgb(c.l * 100, c.a * 128, c.b * 128);
  return [255 - c.k, 255 - c.k, 255 - c.k];
}

/** Lab as Photoshop stores it (white point D50) to sRGB, 0..255. */
export function labToRgb(l: number, a: number, b: number): Rgb {
  const fy = (l + 16) / 116;
  const f = (t: number) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
  const x = 0.9642 * f(fy + a / 500), y = f(fy), z = 0.8249 * f(fy - b / 200);
  return [3.1339 * x - 1.6169 * y - 0.4906 * z, -0.9788 * x + 1.9161 * y + 0.0335 * z, 0.0719 * x - 0.229 * y + 1.4052 * z]
    .map(v => 255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) as Rgb;
}

/** Natural cubic spline, which is what Photoshop draws through curve points. */
export function naturalSpline(points: { x: number; y: number }[]): Tone {
  const p = [...points].sort((a, b) => a.x - b.x).filter((q, i, all) => i === 0 || q.x > all[i - 1].x);
  const n = p.length;
  if (n < 2) return v => (n ? p[0].y : v);
  // Second derivatives, zero at both ends.
  const m = new Array<number>(n).fill(0), u = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const s = (p[i].x - p[i - 1].x) / (p[i + 1].x - p[i - 1].x), k = s * m[i - 1] + 2;
    m[i] = (s - 1) / k;
    const d = (p[i + 1].y - p[i].y) / (p[i + 1].x - p[i].x) - (p[i].y - p[i - 1].y) / (p[i].x - p[i - 1].x);
    u[i] = ((6 * d) / (p[i + 1].x - p[i - 1].x) - s * u[i - 1]) / k;
  }
  for (let i = n - 2; i >= 0; i--) m[i] = i === 0 ? 0 : m[i] * m[i + 1] + u[i];
  return v => {
    if (v <= p[0].x) return clamp(p[0].y);
    if (v >= p[n - 1].x) return clamp(p[n - 1].y);
    let i = 0;
    while (v > p[i + 1].x) i++;
    const h = p[i + 1].x - p[i].x, a = (p[i + 1].x - v) / h, b = 1 - a;
    return clamp(a * p[i].y + b * p[i + 1].y + (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h) / 6);
  };
}

function brightnessContrast(brightness: number, contrast: number, legacy: boolean): Tone {
  if (legacy) {
    const shift = brightness / 255, mid = 127 / 255;
    return contrast > 0 ? v => clamp(((v + shift - mid) * 100) / Math.max(100 - contrast, 1e-9) + mid)
      : v => clamp(((v - mid) * (100 + contrast)) / 100 + mid + shift);
  }
  const b = brightness / 150, k = Math.abs(b), d = ((contrast / 100) * 25) / 255;
  const spline = naturalSpline([{ x: 0, y: 0 }, { x: 63 / 255, y: 63 / 255 - d }, { x: 191 / 255, y: 191 / 255 + d }, { x: 1, y: 1 }]);
  const bend = (t: number) => b * t * (1 - t) * 0.5 * (k * (1.65 * t ** 0.35 - t ** 10) + (1 - k) * (1.96 * t ** 0.4 + t ** 4) + t ** 1.25);
  // The brightness curve is turned by 45 degrees, so the output is looked up between samples.
  const xs = Array.from({ length: 1025 }, (_, i) => i / 1024 - bend(i / 1024)), ys = xs.map((_, i) => spline(i / 1024) + bend(i / 1024));
  return v => {
    let low = 0, high = 1024;
    while (high - low > 1) { const mid = (low + high) >> 1; if (xs[mid] <= v) low = mid; else high = mid; }
    const span = xs[high] - xs[low];
    return clamp(ys[low] + (span > 0 ? clamp((v - xs[low]) / span) : 0) * (ys[high] - ys[low]));
  };
}

function toHsl([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (d < 1e-9) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, d / (1 - Math.abs(2 * l - 1)), l];
}

function fromHsl(out: Rgb, h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h * 12) % 12; return clamp(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  out[0] = f(0); out[1] = f(8); out[2] = f(4);
}

/** Gives the colour another luminance, keeping hue. */
export function setLum(c: Rgb, l: number) {
  const d = l - lum(c);
  const r = c.map(v => v + d), min = Math.min(...r), max = Math.max(...r);
  for (let i = 0; i < 3; i++) {
    let v = r[i];
    if (min < 0) v = l + ((v - l) * l) / Math.max(l - min, 1e-9);
    if (max > 1) v = l + ((v - l) * (1 - l)) / Math.max(max - l, 1e-9);
    c[i] = clamp(v);
  }
}

const lighten = (v: number, l: number) => (l > 0 ? v * (1 - l) + l : v * (1 + l));
const saturate = (s: number, by: number) => clamp(by > 0 ? s / (1.01 - by) : s * (1 + by));

function hueSaturation(a: Extract<AdjustmentLayer, { type: 'hue/saturation' }>): ColorChange {
  if (a.colorize) {
    const { hue, saturation, lightness } = a.colorization ?? { hue: 0, saturation: 25, lightness: 0 };
    return c => fromHsl(c, (((hue / 360) % 1) + 1) % 1, saturation / 100, clamp(lighten(toHsl(c)[2], lightness / 100)));
  }
  const master = a.master ?? { hue: 0, saturation: 0, lightness: 0 };
  const ranges = [a.reds, a.yellows, a.greens, a.cyans, a.blues, a.magentas].filter(r => r && (r.hue || r.saturation || r.lightness)) as NonNullable<typeof a.reds>[];
  const around = (v: number) => ((v % 360) + 360) % 360;
  /** 1 in the middle of the range, falling to 0 at its ends. */
  const share = (hue: number, r: (typeof ranges)[number]) => {
    const h = around(hue - r.a), left = around(r.b - r.a), middle = around(r.c - r.a), right = around(r.d - r.a);
    return h < left ? h / left : h <= middle ? 1 : h < right ? (right - h) / (right - middle) : 0;
  };
  return c => {
    for (let i = 0; i < 3; i++) c[i] = clamp(lighten(c[i], master.lightness / 100));
    let [h, s, l] = toHsl(c);
    let hue = 0, sat = 0, light = 0;
    if (s > 0) for (const r of ranges) {
      const k = share(h * 360, r);
      hue += r.hue * k; sat += (r.saturation / 100) * k; light += (r.lightness / 100) * k;
    }
    if (light) {
      // The lightness of one range moves only as far as the colour is saturated.
      for (let i = 0; i < 3; i++) c[i] += ((light > 0 ? Math.max(...c) : Math.min(...c)) - c[i]) * clamp(Math.abs(light));
      [h, s, l] = toHsl(c);
    }
    fromHsl(c, (((h + (hue + master.hue) / 360) % 1) + 1) % 1, saturate(saturate(s, master.saturation / 100), clamp(sat, -1, 1)), l);
  };
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const linearSpace = { into: (c: number[]) => c.map(v => toLinear(v / 255)), out: (c: number[]) => c.map(v => 255 * toSrgb(clamp(v))) };
/** OKLab, in which equal steps look equal. */
const labSpace = {
  into: (rgb: number[]) => {
    const [r, g, b] = linearSpace.into(rgb);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  },
  out: ([L, a, b]: number[]) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return linearSpace.out([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]);
  },
};

/** Opacity and colour along a gradient; stops may be unsorted and carry midpoints. */
export function gradientAt(colorStops: ColorStop[] = [], opacityStops: OpacityStop[] = [], method: InterpolationMethod = 'classic', smoothness = 1) {
  const space = method === 'linear' ? linearSpace : method === 'classic' ? { into: (c: number[]) => c, out: (c: number[]) => c } : labSpace;
  const bend = clamp(smoothness) / 2;
  const reader = (stops: { location: number; midpoint: number; value: number[] }[]) => {
    const s = [...stops].sort((a, b) => a.location - b.location);
    return (t: number): number[] => {
      if (t <= s[0].location) return s[0].value;
      const i = s.findIndex(q => q.location >= t);
      if (i < 0) return s[s.length - 1].value;
      const a = s[i - 1], b = s[i], m = clamp(b.midpoint || 0.5, 0.01, 0.99);
      const k = (t - a.location) / Math.max(b.location - a.location, 1e-9);
      const mixed = k < m ? (0.5 * k) / m : 0.5 + (0.5 * (k - m)) / (1 - m);
      const u = (1 - bend) * mixed + bend * mixed * mixed * (3 - 2 * mixed);
      return a.value.map((v, n) => v + (b.value[n] - v) * u);
    };
  };
  const color = reader((colorStops.length ? colorStops : [{ color: { r: 0, g: 0, b: 0 }, location: 0, midpoint: 0.5 }]).map(s => ({
    ...s, value: space.into(psdColor(s.color, s.type === 'background' ? [255, 255, 255] : [0, 0, 0])),
  })));
  const opacity = reader((opacityStops.length ? opacityStops : [{ opacity: 1, location: 0, midpoint: 0.5 }]).map(s => ({ ...s, value: [s.opacity] })));
  return (t: number) => ({ color: space.out(color(t)) as Rgb, opacity: opacity(t)[0] });
}

function selectiveColor(a: Extract<AdjustmentLayer, { type: 'selective color' }>): ColorChange {
  const absolute = a.mode === 'absolute';
  const families = [a.reds, a.yellows, a.greens, a.cyans, a.blues, a.magentas, a.whites, a.neutrals, a.blacks];
  return c => {
    const [r, g, b] = c, max = Math.max(r, g, b), min = Math.min(r, g, b), mid = r + g + b - max - min;
    const primary = max - mid, secondary = mid - min;
    const weights = [r === max ? primary : 0, b === min ? secondary : 0, g === max ? primary : 0, r === min ? secondary : 0,
      b === max ? primary : 0, g === min ? secondary : 0, min > 0.5 ? (min - 0.5) * 2 : 0,
      1 - Math.abs(max - 0.5) - Math.abs(min - 0.5), max < 0.5 ? (0.5 - max) * 2 : 0];
    const source: Rgb = [r, g, b];
    families.forEach((f, i) => {
      if (!f || weights[i] <= 0) return;
      const k = f.k / 100;
      [f.c, f.m, f.y].forEach((ink, n) => {
        const v = source[n], amount = ink / 100;
        c[n] += clamp(((-1 - amount) * k - amount) * (absolute ? 1 : 1 - v), -v, 1 - v) * weights[i];
      });
    });
    for (let i = 0; i < 3; i++) c[i] = clamp(c[i]);
  };
}

function colorBalance(a: Extract<AdjustmentLayer, { type: 'color balance' }>): ColorChange {
  const rows = [a.shadows, a.midtones, a.highlights].map(v => (v ? [v.cyanRed / 100, v.magentaGreen / 100, v.yellowBlue / 100] : [0, 0, 0]));
  return c => {
    const l = lum(c), light = (Math.max(...c) + Math.min(...c)) / 2;
    const low = clamp((light - 0.333) / -0.25 + 0.5) * 0.7, high = clamp((light + 0.333 - 1) / 0.25 + 0.5) * 0.7;
    const middle = clamp((light - 0.333) / 0.25 + 0.5) * clamp((light + 0.333 - 1) / -0.25 + 0.5) * 0.7;
    for (let i = 0; i < 3; i++) c[i] = clamp(c[i] + rows[0][i] * low + rows[1][i] * middle + rows[2][i] * high);
    if (a.preserveLuminosity !== false) setLum(c, l);
  };
}

const perChannel = (tones: (Tone | undefined)[], all?: Tone): ColorChange => {
  const tables = [0, 1, 2].map(i => Float32Array.from({ length: 256 }, (_, v) => {
    const first = tones[i]?.(v / 255) ?? v / 255;
    return clamp(all ? all(first) : first);
  }));
  return c => { for (let i = 0; i < 3; i++) c[i] = tables[i][Math.round(c[i] * 255)]; };
};

/** Null when the adjustment is unknown or damaged. */
export function photoshopChange(a: AdjustmentLayer): ColorChange | null {
  switch (a.type) {
    case 'invert': return c => { for (let i = 0; i < 3; i++) c[i] = 1 - c[i]; };
    case 'brightness/contrast': return perChannel([], brightnessContrast(a.brightness ?? 0, a.contrast ?? 0, !!a.useLegacy));
    case 'levels': {
      const tones = (a.channels ?? []).map(l => {
        const black = l.shadowInput / 255, range = l.highlightInput / 255 - black || 1, gamma = clamp(l.midtoneInput || 1, 0.01, 9.99);
        const from = l.shadowOutput / 255, to = l.highlightOutput / 255;
        return (v: number) => clamp((v - black) / range) ** (1 / gamma) * (to - from) + from;
      });
      return perChannel(tones.slice(1, 4), tones[0]);
    }
    case 'curves': {
      const tones = [0, 1, 2, 3].map(i => {
        const points = a.channels?.[i], values = a.values?.[i];
        if (values && values.length === 256) return (v: number) => values[Math.round(v * 255)] / 255;
        return points && points.length > 1 ? naturalSpline(points.map(p => ({ x: p.input / 255, y: p.output / 255 }))) : undefined;
      });
      return perChannel(tones.slice(1), tones[0]);
    }
    case 'exposure': {
      const gain = 2 ** (a.exposure ?? 0), offset = a.offset ?? 0, gamma = clamp(a.gamma ?? 1, 0.01, 9.99);
      return perChannel([], v => clamp(v ** 2.2 * gain + offset) ** (1 / gamma / 2.2));
    }
    case 'posterize': {
      const levels = clamp(a.levels ?? 4, 2, 255);
      return perChannel([], v => Math.floor((255 / 256) * v * levels) / (levels - 1));
    }
    case 'threshold': {
      const level = a.level ?? 128;
      return c => { c[0] = c[1] = c[2] = Math.round(lum(c) * 255) >= level ? 1 : 0; };
    }
    case 'hue/saturation': return hueSaturation(a);
    case 'color balance': return colorBalance(a);
    case 'selective color': return selectiveColor(a);
    case 'black & white': {
      const sliders = [a.reds ?? 40, a.yellows ?? 60, a.greens ?? 40, a.cyans ?? 60, a.blues ?? 20, a.magentas ?? 80].map(v => v / 100);
      const tint = a.useTint ? psdColor(a.tintColor).map(v => v / 255) as Rgb : null;
      return c => {
        const [r, g, b] = c, max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        const i = Math.floor(h) % 6, f = h - Math.floor(h);
        const gray = clamp(min + d * (sliders[i] * (1 - f) + sliders[(i + 1) % 6] * f));
        if (tint) { c[0] = tint[0]; c[1] = tint[1]; c[2] = tint[2]; setLum(c, gray); } else c[0] = c[1] = c[2] = gray;
      };
    }
    case 'channel mixer': {
      const rows = a.monochrome ? [a.gray, a.gray, a.gray] : [a.red, a.green, a.blue];
      if (!rows.every(r => r)) return null;
      return c => {
        const [r, g, b] = c;
        rows.forEach((m, i) => { c[i] = clamp((m!.red * r + m!.green * g + m!.blue * b + (m!.constant ?? 0)) / 100); });
      };
    }
    case 'photo filter': {
      const color = psdColor(a.color, [236, 138, 0]).map(v => v / 255), density = (a.density ?? 25) / 100;
      return c => {
        const l = lum(c);
        for (let i = 0; i < 3; i++) c[i] *= 1 - density + color[i] * density;
        if (a.preserveLuminosity !== false) setLum(c, l);
      };
    }
    case 'gradient map': {
      if (a.gradientType === 'noise' || !a.colorStops?.length) return null;
      const at = gradientAt(a.colorStops, [], a.method, a.smoothness);
      const table = Array.from({ length: 1024 }, (_, i) => at(a.reverse ? 1 - i / 1023 : i / 1023).color.map(v => v / 255));
      return c => { const [r, g, b] = table[Math.round(clamp(lum(c)) * 1023)]; c[0] = r; c[1] = g; c[2] = b; };
    }
    default: return null;
  }
}

/** Applies the adjustment to RGBA pixels in place. */
export function applyPhotoshop(d: Uint8ClampedArray, a: AdjustmentLayer): void {
  const change = photoshopChange(a);
  if (!change) return;
  const c: Rgb = [0, 0, 0];
  // Neighbouring pixels are often equal.
  let last = -1, r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    if (key !== last) {
      c[0] = d[i] / 255; c[1] = d[i + 1] / 255; c[2] = d[i + 2] / 255;
      change(c);
      r = c[0] * 255; g = c[1] * 255; b = c[2] * 255;
      last = key;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}
