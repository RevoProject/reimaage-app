import { describe, expect, it } from 'vitest';
import { defaultAdjustments } from '../lib/pixels';
import { fromPsdAdjustment, toPsdAdjustments } from './psdAdjustments';

describe('PSD adjustments', () => {
  it('come back unchanged', () => {
    const adjustments = {
      brightness: 12, contrast: -7, exposure: 0.5, hue: 30, saturation: -20, lightness: 5, vibrance: 40, invert: true,
      levels: { inputBlack: 10, inputMid: 90, inputWhite: 230 }, channelMixer: [90, 10, 0, 0, 100, 0, 5, 5, 90],
      colorBalance: { red: 10, green: -20, blue: 30 }, photoFilter: { color: '#ff8800', density: 40 }, bw: { red: 40, green: 40, blue: 20 },
    };
    const back = toPsdAdjustments({ ...defaultAdjustments(), ...adjustments }).map(a => fromPsdAdjustment(a)!.adjustments);
    // Vibrance has its own saturation in PSD files, which must not hide the one from Hue/Saturation.
    const merged = Object.assign({}, ...back, back.find(a => a.hue !== undefined));
    expect(merged).toEqual(adjustments);
  });

  it('are refused when there is no equivalent', () => {
    expect(fromPsdAdjustment({ type: 'posterize', levels: 4 })).toBeNull();
  });
});
