/** Slider dialogs. Adjustments stay editable on the layer; filters change its pixels. */
import type { Adjustments } from '../types/editor';
import type { FilterName } from '../lib/pixels';

export type EffectValues = Record<string, number | string>;

export interface EffectField {
  key: string;
  label: string;
  type?: 'range' | 'color';
  min?: number;
  max?: number;
  step?: number;
  default: number | string;
  unit?: string;
}

export type Effect = { title: string; fields: EffectField[]; hint?: string } & (
  | { kind: 'adjustment'; read: (a: Partial<Adjustments>) => EffectValues | undefined; write: (v: any) => Partial<Adjustments> }
  | { kind: 'filter'; filter: FilterName }
);

const range = (key: string, label: string, min: number, max: number, def: number, step = 1, unit = ''): EffectField =>
  ({ key, label, min, max, default: def, step, unit });

const mixerKeys = ['rr', 'rg', 'rb', 'gr', 'gg', 'gb', 'br', 'bg', 'bb'];
const names = ['Red', 'Green', 'Blue'];

export const effects: Record<string, Effect> = {
  exposure: {
    title: 'Exposure', kind: 'adjustment', fields: [range('exposure', 'Exposure', -5, 5, 0, 0.1, ' EV')],
    read: a => ({ exposure: Math.max(-5, Math.min(5, a.exposure ?? 0)) }), write: v => ({ exposure: v.exposure }),
  },
  vibrance: {
    title: 'Vibrance', kind: 'adjustment', fields: [range('vibrance', 'Vibrance', -100, 100, 0)],
    read: a => ({ vibrance: a.vibrance ?? 0 }), write: v => ({ vibrance: v.vibrance }),
  },
  'color-balance': {
    title: 'Color Balance', kind: 'adjustment',
    fields: [range('red', 'Cyan – Red', -100, 100, 0), range('green', 'Magenta – Green', -100, 100, 0), range('blue', 'Yellow – Blue', -100, 100, 0)],
    read: a => a.colorBalance, write: v => ({ colorBalance: { ...v } }),
  },
  bw: {
    title: 'Black & White', kind: 'adjustment',
    fields: [range('red', 'Reds', -100, 200, 30, 1, '%'), range('green', 'Greens', -100, 200, 59, 1, '%'), range('blue', 'Blues', -100, 200, 11, 1, '%')],
    read: a => a.bw, write: v => ({ bw: { ...v } }),
  },
  'photo-filter': {
    title: 'Photo Filter', kind: 'adjustment',
    fields: [{ key: 'color', label: 'Color', type: 'color', default: '#f59e0b' }, range('density', 'Density', 0, 100, 25, 1, '%')],
    read: a => a.photoFilter, write: v => ({ photoFilter: { ...v } }),
  },
  'channel-mixer': {
    title: 'Channel Mixer', kind: 'adjustment',
    fields: mixerKeys.map((key, i) => range(key, `${names[Math.floor(i / 3)]} output: ${names[i % 3]}`, -200, 200, i % 4 === 0 ? 100 : 0, 1, '%')),
    read: a => a.channelMixer && Object.fromEntries(mixerKeys.map((k, i) => [k, a.channelMixer![i]])),
    write: v => ({ channelMixer: mixerKeys.map(k => v[k]) }),
  },
  'gaussian-blur': { title: 'Gaussian Blur', kind: 'filter', filter: 'gaussian', fields: [range('radius', 'Radius', 0.1, 50, 2, 0.1, ' px')] },
  'unsharp-mask': {
    title: 'Unsharp Mask', kind: 'filter', filter: 'unsharp',
    fields: [range('amount', 'Amount', 1, 300, 80, 1, '%'), range('radius', 'Radius', 0.1, 20, 1.5, 0.1, ' px'), range('threshold', 'Threshold', 0, 50, 0)],
  },
  clarity: { title: 'Clarity', kind: 'filter', filter: 'clarity', fields: [range('amount', 'Amount', -100, 100, 40)] },
  'reduce-noise': { title: 'Reduce Noise', kind: 'filter', filter: 'noise', fields: [range('strength', 'Strength', 1, 100, 30)] },
  twirl: { title: 'Twirl', kind: 'filter', filter: 'twirl', fields: [range('angle', 'Angle', -720, 720, 90, 1, '°')] },
  pixelate: { title: 'Pixelate', kind: 'filter', filter: 'pixelate', fields: [range('size', 'Cell Size', 2, 100, 10, 1, ' px')] },
  sepia: { title: 'Sepia', kind: 'filter', filter: 'sepia', fields: [range('strength', 'Strength', 0, 100, 80, 1, '%')] },
  vintage: {
    title: 'Vintage', kind: 'filter', filter: 'vintage',
    fields: [range('strength', 'Strength', 0, 100, 80, 1, '%'), range('vignette', 'Vignette', 0, 100, 40, 1, '%')],
  },
  'remove-bg': {
    title: 'Remove Background', kind: 'filter', filter: 'remove-background', fields: [range('tolerance', 'Tolerance', 0, 150, 32)],
    hint: 'Clears the area connected to the corners. Works best on a plain background.',
  },
};
