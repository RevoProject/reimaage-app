/** Translates colour adjustments between ReImaage and PSD files. */
import type { AdjustmentLayer, Color } from 'ag-psd';
import { colorMatrix, hexToRgb } from '../lib/pixels';
import { photoshopChange, psdColor } from '../lib/photoshopColor';
import type { Adjustments } from '../types/editor';

export const toHex = (c: Color | undefined, fallback: string) =>
  c ? '#' + psdColor(c).map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('') : fallback;

/**
 * Adjustment layers that look in Photoshop as they do here. Our formulas differ from Photoshop's dialogs of the same
 * name, so some become another kind of layer that gives the same colours. One of ours may need several.
 */
export function toPsdAdjustments(a: Adjustments): AdjustmentLayer[] {
  if (a.exact) return [a.exact];
  const out: AdjustmentLayer[] = [];
  const row = (red: number, green: number, blue: number) => ({ red, green, blue, constant: 0 });
  const mixer = (m: number[]) => {
    const p = m.map(v => Math.max(-200, Math.min(200, Math.round(v * 100))));
    out.push({ type: 'channel mixer', monochrome: false, red: row(p[0], p[1], p[2]), green: row(p[3], p[4], p[5]), blue: row(p[6], p[7], p[8]) });
  };
  if (a.exposure || a.brightness) {
    // Exposure works on linear light, where our gain is the same gain raised to 2.2.
    const gain = 2 ** a.exposure * Math.max(1e-3, 1 + a.brightness / 100);
    out.push({ type: 'exposure', exposure: Math.max(-20, Math.min(20, 2.2 * Math.log2(gain))), offset: 0, gamma: 1 });
  }
  if (a.contrast) {
    const contrast = a.contrast > 0 ? 100 - 100 / (1 + a.contrast / 100) : a.contrast;
    out.push({ type: 'brightness/contrast', brightness: 0, contrast: Math.round(contrast), meanValue: 127, useLegacy: true });
  }
  const level = (from: number, to: number) => ({ shadowInput: 0, highlightInput: 255, shadowOutput: from, highlightOutput: to, midtoneInput: 1 });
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
    const line = [{ input: 0, output: 0 }, { input: 255, output: 255 }];
    const bent = (shift: number) => Array.from({ length: 17 }, (_, i) => {
      const v = i / 16;
      return { input: Math.round(v * 255), output: Math.round(255 * Math.max(0, Math.min(1, v + (shift / 100) * 0.5 * (1 - Math.abs(2 * v - 1))))) };
    });
    out.push({ type: 'curves', channels: [line, bent(red), bent(green), bent(blue)] });
  }
  if (a.hue || a.saturation) mixer(colorMatrix(a.hue, a.saturation));
  if (a.vibrance) out.push({ type: 'vibrance', vibrance: a.vibrance, saturation: 0 });
  if (a.lightness) out.push({ type: 'levels', channels: [a.lightness > 0 ? level(Math.round(2.55 * a.lightness), 255) : level(0, Math.round(255 + 2.55 * a.lightness))] });
  if (a.channelMixer) mixer(a.channelMixer.map(v => v / 100));
  // Without colour, a channel mixer with the same weights gives exactly our black and white.
  const bw = a.bw ?? (a.grayscale ? { red: 30, green: 59, blue: 11 } : null);
  if (bw) out.push({ type: 'channel mixer', monochrome: true, gray: { ...bw, constant: 0 } });
  if (a.photoFilter?.density) {
    const density = a.photoFilter.density / 100;
    const [r, g, b] = hexToRgb(a.photoFilter.color).map(v => 1 - density + (v / 255) * density);
    mixer([r, 0, 0, 0, g, 0, 0, 0, b]);
  }
  if (a.invert) out.push({ type: 'invert' });
  return out;
}

/**
 * What our dialogs show for an adjustment from Photoshop. Its colours are calculated from `exact`, except for
 * vibrance, whose formula is not known. Null when it cannot be shown at all.
 */
export function fromPsdAdjustment(a: AdjustmentLayer): { kind?: string; adjustments: Partial<Adjustments> } | null {
  const similar = closest(a);
  if (similar && isOurs(a)) return similar;
  return photoshopChange(a) ? { ...similar, adjustments: { ...similar?.adjustments, exact: a } } : null;
}

/** Settings with which our own formula gives the same colours, so the layer stays fully editable. */
function isOurs(a: AdjustmentLayer): boolean {
  switch (a.type) {
    case 'vibrance': case 'invert': return true;
    case 'exposure': return !a.offset && (a.gamma ?? 1) === 1 && Math.abs(a.exposure ?? 0) <= 11;
    case 'brightness/contrast': return !!a.useLegacy && !a.brightness && (a.contrast ?? 0) <= 0;
    case 'levels': return !a.channels?.slice(1).some(c => c && (c.shadowInput || c.highlightInput !== 255 || c.midtoneInput !== 1 || c.shadowOutput || c.highlightOutput !== 255)) &&
      a.channels?.[0].shadowOutput === 0 && a.channels[0].highlightOutput === 255;
    case 'channel mixer': return [a.gray, a.red, a.green, a.blue].every(c => !c?.constant);
    default: return false;
  }
}

/** The nearest settings of our own dialogs. */
function closest(a: AdjustmentLayer): { kind: string; adjustments: Partial<Adjustments> } | null {
  switch (a.type) {
    case 'invert': return { kind: 'invert', adjustments: { invert: true } };
    case 'exposure': return { kind: 'exposure', adjustments: { exposure: (a.exposure ?? 0) / 2.2 } };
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
