/** Translates colour adjustments between ReImaage and PSD files. */
import type { AdjustmentLayer, Color } from 'ag-psd';
import { hexToRgb } from '../lib/pixels';
import type { Adjustments } from '../types/editor';

const toRgb = (hex: string) => { const [r, g, b] = hexToRgb(hex); return { r, g, b }; };
export const toHex = (c: Color | undefined, fallback: string) =>
  c && 'r' in c ? '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('') : fallback;

/** Photoshop has one kind of adjustment per layer, so one of ours may need several. */
export function toPsdAdjustments(a: Adjustments): AdjustmentLayer[] {
  const out: AdjustmentLayer[] = [];
  if (a.exposure) out.push({ type: 'exposure', exposure: a.exposure, offset: 0, gamma: 1 });
  if (a.brightness || a.contrast) out.push({ type: 'brightness/contrast', brightness: a.brightness, contrast: a.contrast });
  if (a.levels) {
    const { inputBlack, inputMid, inputWhite } = a.levels;
    const gamma = Math.log(Math.max(1, inputMid) / 256) / Math.log(0.5);
    out.push({ type: 'levels', channels: [{ shadowInput: inputBlack, highlightInput: inputWhite, shadowOutput: 0, highlightOutput: 255, midtoneInput: gamma }] });
  }
  if (a.curves) {
    out.push({ type: 'curves', channels: [a.curves.points.map(p => ({ input: Math.round(p.x * 255), output: Math.round(p.y * 255) }))] });
  }
  if (a.colorBalance) {
    const { red, green, blue } = a.colorBalance;
    const none = { cyanRed: 0, magentaGreen: 0, yellowBlue: 0 };
    out.push({ type: 'color balance', shadows: none, midtones: { cyanRed: red, magentaGreen: green, yellowBlue: blue }, highlights: none, preserveLuminosity: false });
  }
  if (a.hue || a.saturation || a.lightness) {
    out.push({ type: 'hue/saturation', master: { hue: a.hue, saturation: a.saturation, lightness: a.lightness } as never });
  }
  if (a.vibrance) out.push({ type: 'vibrance', vibrance: a.vibrance, saturation: 0 });
  // Without colour, a channel mixer with the same weights gives exactly our black and white.
  const bw = a.bw ?? (a.grayscale ? { red: 30, green: 59, blue: 11 } : null);
  const mix = a.channelMixer;
  const row = (i: number) => ({ red: mix![i], green: mix![i + 1], blue: mix![i + 2], constant: 0 });
  if (mix) out.push({ type: 'channel mixer', monochrome: false, red: row(0), green: row(3), blue: row(6) });
  if (bw) out.push({ type: 'channel mixer', monochrome: true, gray: { ...bw, constant: 0 } });
  if (a.photoFilter?.density) out.push({ type: 'photo filter', color: toRgb(a.photoFilter.color), density: a.photoFilter.density, preserveLuminosity: false });
  if (a.invert) out.push({ type: 'invert' });
  return out;
}

/** Null when there is no equivalent. */
export function fromPsdAdjustment(a: AdjustmentLayer): { kind: string; adjustments: Partial<Adjustments> } | null {
  switch (a.type) {
    case 'invert': return { kind: 'invert', adjustments: { invert: true } };
    case 'exposure': return { kind: 'exposure', adjustments: { exposure: a.exposure ?? 0 } };
    case 'brightness/contrast': return { kind: 'brightness', adjustments: { brightness: a.brightness ?? 0, contrast: a.contrast ?? 0 } };
    case 'vibrance': return { kind: 'vibrance', adjustments: { vibrance: a.vibrance ?? 0, saturation: a.saturation ?? 0 } };
    case 'levels': {
      const c = a.channels?.[0];
      return c ? { kind: 'levels', adjustments: { levels: {
        inputBlack: c.shadowInput, inputWhite: c.highlightInput, inputMid: Math.max(1, Math.min(254, Math.round(256 * 0.5 ** (c.midtoneInput || 1)))),
      } } } : null;
    }
    case 'curves': {
      const c = a.channels?.[0];
      return c && c.length > 1 ? { kind: 'curves', adjustments: { curves: { points: c.map(p => ({ x: p.input / 255, y: p.output / 255 })) } } } : null;
    }
    case 'hue/saturation':
      return a.colorize || !a.master ? null
        : { kind: 'hue-sat', adjustments: { hue: a.master.hue, saturation: a.master.saturation, lightness: a.master.lightness } };
    case 'color balance': {
      const m = a.midtones;
      return m ? { kind: 'color-balance', adjustments: { colorBalance: { red: m.cyanRed, green: m.magentaGreen, blue: m.yellowBlue } } } : null;
    }
    case 'photo filter':
      return { kind: 'photo-filter', adjustments: { photoFilter: { color: toHex(a.color, '#f59e0b'), density: a.density ?? 25 } } };
    case 'channel mixer': {
      if (a.monochrome) return a.gray ? { kind: 'bw', adjustments: { bw: { red: a.gray.red, green: a.gray.green, blue: a.gray.blue } } } : null;
      const rows = [a.red, a.green, a.blue];
      return rows.every(r => r) ? { kind: 'channel-mixer', adjustments: { channelMixer: rows.flatMap(r => [r!.red, r!.green, r!.blue]) } } : null;
    }
    default: return null;
  }
}
