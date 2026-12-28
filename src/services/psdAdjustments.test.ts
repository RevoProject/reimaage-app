import { describe, expect, it } from 'vitest';
import type { AdjustmentLayer } from 'ag-psd';
import { applyPhotoshop } from '../lib/photoshopColor';
import { applyAdjustments, defaultAdjustments } from '../lib/pixels';
import { fromPsdAdjustment, toPsdAdjustments } from './psdAdjustments';

const colors = () => new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 200, 100, 50, 255, 30, 90, 160, 255, 128, 128, 128, 255, 90, 200, 120, 255]);

describe('PSD adjustments', () => {
  it.each([
    { brightness: 20 }, { brightness: -40, exposure: 0.5 }, { contrast: 40 }, { contrast: -30 }, { hue: 40 }, { saturation: -50 }, { lightness: 25 }, { lightness: -25 },
    { levels: { inputBlack: 20, inputMid: 90, inputWhite: 230 } }, { colorBalance: { red: 40, green: -20, blue: 10 } }, { photoFilter: { color: '#ff8800', density: 40 } },
    { bw: { red: 40, green: 40, blue: 20 } }, { channelMixer: [90, 10, 0, 0, 100, 0, 5, 5, 90] }, { invert: true },
  ])('look in Photoshop as they do here: %o', settings => {
    const adjustments = { ...defaultAdjustments(), ...settings };
    const ours = colors(), theirs = colors(), again = colors();
    applyAdjustments(ours, adjustments);
    for (const a of toPsdAdjustments(adjustments)) {
      applyPhotoshop(theirs, a);
      applyAdjustments(again, { ...defaultAdjustments(), ...fromPsdAdjustment(a)!.adjustments });
    }
    ours.forEach((v, i) => {
      expect(Math.abs(v - theirs[i])).toBeLessThanOrEqual(4);
      expect(Math.abs(v - again[i])).toBeLessThanOrEqual(4);
    });
  });

  it('keep settings that our dialogs do not have', () => {
    const levels: AdjustmentLayer = { type: 'posterize', levels: 2 };
    expect(fromPsdAdjustment(levels)?.adjustments.exact).toEqual(levels);
    expect(toPsdAdjustments({ ...defaultAdjustments(), exact: levels })).toEqual([levels]);
  });

  it('are refused when they cannot be calculated', () => {
    expect(fromPsdAdjustment({ type: 'color lookup' })).toBeNull();
  });
});
