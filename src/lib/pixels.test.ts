import { describe, expect, it } from 'vitest';
import { applyAdjustments, curveFunction, defaultAdjustments, floodFill, gaussianBlur, heal, pixelate, removeBackground, runFilter, similarPixels, twirl } from './pixels';

const px = (...v: number[]) => new Uint8ClampedArray(v);
const adjust = (color: number[], patch: object) => {
  const d = px(...color);
  applyAdjustments(d, { ...defaultAdjustments(), ...patch });
  return [...d];
};
const solid = (w: number, h: number, c: number[]) => new Uint8ClampedArray(Array.from({ length: w * h }, () => c).flat());

describe('adjustments', () => {
  it('neutral settings change nothing', () => {
    const neutral = { levels: { inputBlack: 0, inputMid: 128, inputWhite: 255 }, curves: { points: [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, { x: 1, y: 1 }] } };
    for (const c of [[0, 0, 0, 255], [10, 128, 240, 255], [255, 255, 255, 40]]) expect(adjust(c, neutral)).toEqual(c);
  });
  it('one stop of exposure doubles the value', () => expect(adjust([50, 60, 70, 255], { exposure: 1 })).toEqual([100, 120, 140, 255]));
  it('levels stretch the range between black and white', () => {
    const levels = { inputBlack: 50, inputMid: 128, inputWhite: 200 };
    expect(adjust([50, 200, 125, 255], { levels })).toEqual([0, 255, 128, 255]);
  });
  it('invert, grayscale and hue rotation', () => {
    expect(adjust([0, 100, 255, 255], { invert: true })).toEqual([255, 155, 0, 255]);
    const [r, g, b] = adjust([200, 40, 90, 255], { grayscale: true });
    expect(r === g && g === b).toBe(true);
    const turned = adjust([200, 40, 90, 255], { hue: 360 });
    [200, 40, 90, 255].forEach((v, i) => expect(Math.abs(turned[i] - v)).toBeLessThanOrEqual(1));
  });
  it('photo filter darkens only the missing colours', () => {
    expect(adjust([200, 200, 200, 255], { photoFilter: { color: '#ff0000', density: 100 } })).toEqual([200, 0, 0, 255]);
  });
  it('color balance leaves black and white alone', () => {
    const colorBalance = { red: 100, green: 0, blue: -100 };
    expect(adjust([0, 0, 0, 255], { colorBalance })).toEqual([0, 0, 0, 255]);
    expect(adjust([255, 255, 255, 255], { colorBalance })).toEqual([255, 255, 255, 255]);
    expect(adjust([128, 128, 128, 255], { colorBalance })[0]).toBeGreaterThan(180);
  });
  it('swaps channels', () => expect(adjust([10, 20, 30, 255], { channelMixer: [0, 0, 100, 0, 100, 0, 100, 0, 0] })).toEqual([30, 20, 10, 255]));
});

it('the curve passes through its points and never overshoots', () => {
  const points = [{ x: 0, y: 0 }, { x: 0.4, y: 0.9 }, { x: 0.5, y: 0.9 }, { x: 1, y: 1 }];
  const f = curveFunction(points);
  for (const p of points) expect(f(p.x)).toBeCloseTo(p.y);
  for (let x = 0; x < 1; x += 0.01) expect(f(x + 0.01)).toBeGreaterThanOrEqual(f(x) - 1e-9);
});

describe('filters', () => {
  it('blur keeps a flat area and does not darken transparent edges', () => {
    expect([...gaussianBlur(solid(8, 6, [10, 20, 30, 255]), 8, 6, 3)]).toEqual([...solid(8, 6, [10, 20, 30, 255])]);
    const d = solid(9, 1, [0, 0, 0, 0]);
    d.set([200, 100, 50, 255], 16);
    const out = gaussianBlur(d, 9, 1, 1);
    expect(out[4 * 3 + 3]).toBeGreaterThan(0);
    expect(Math.abs(out[4 * 3] - 200)).toBeLessThanOrEqual(1);
  });
  it('pixelate averages each cell', () => expect([...pixelate(px(0, 0, 0, 255, 100, 100, 100, 255), 2, 1, 2)]).toEqual([50, 50, 50, 255, 50, 50, 50, 255]));
  it('zero twirl changes nothing', () => {
    const d = Uint8ClampedArray.from({ length: 100 }, (_, i) => (i * 37) % 256);
    expect([...twirl(d, 5, 5, 0)]).toEqual([...d]);
  });
  it('every filter returns an image of the same size', () => {
    const p = { radius: 2, amount: 50, threshold: 0, strength: 60, angle: 90, size: 3, tolerance: 10 };
    for (const name of ['gaussian', 'unsharp', 'clarity', 'noise', 'twirl', 'pixelate', 'remove-background'] as const) {
      expect(runFilter(name, solid(7, 5, [9, 9, 9, 255]), 7, 5, p)).toHaveLength(140);
    }
  });
});

describe('flood fill', () => {
  // Two white columns separated by a black one, on every row.
  const image = new Uint8ClampedArray(Array.from({ length: 9 }, (_, i) => (i % 3 === 1 ? [0, 0, 0, 255] : [255, 255, 255, 255])).flat());
  it('stays inside its area and does not wrap around the row end', () => {
    expect([...floodFill(image, 3, 3, [0], 10)].map(v => v / 255)).toEqual([1, 0, 0, 1, 0, 0, 1, 0, 0]);
  });
  it('removes the background but not the same colour inside the subject', () => {
    const d = solid(5, 5, [255, 255, 255, 255]);
    for (const p of [6, 7, 8, 11, 13, 16, 17, 18]) d.set([0, 0, 0, 255], p * 4);
    const out = removeBackground(d, 5, 5, 10);
    expect(out[3]).toBe(0);
    expect(out[12 * 4 + 3]).toBe(255);
    expect(out[6 * 4 + 3]).toBe(255);
  });
});

describe('retouching and colour selection', () => {
  const gray = (values: number[]) => Uint8ClampedArray.from(values.flatMap(v => [v, v, v, 255]));

  it('finds similar pixels that are not connected', () => {
    expect([...similarPixels(gray([10, 200, 12, 60]), 4, 1, 0, 5)]).toEqual([255, 0, 255, 0]);
  });

  it('heals with the texture of the source and the light of the surroundings', () => {
    const w = 40, h = 40, texture = (i: number) => (i % 2 ? 8 : -8);
    const source = gray(Array.from({ length: w * h }, (_, i) => 60 + texture(i)));
    const wanted = Array.from({ length: w * h }, (_, i) => 100 + (i % w) * 2 + texture(i));
    const mask = Uint8Array.from({ length: w * h }, (_, i) => (Math.hypot(i % w - 20, Math.floor(i / w) - 20) < 10 ? 255 : 0));
    const healed = heal(gray(wanted.map((v, i) => (mask[i] ? 0 : v))), source, mask, w, h);
    const worst = Math.max(...wanted.map((v, i) => Math.abs(v - healed[i * 4])));
    expect(worst).toBeLessThanOrEqual(3);
  });

  it('keeps the source when there is nothing around to adapt to', () => {
    const source = gray([50, 60, 70, 80]);
    expect(heal(new Uint8ClampedArray(16), source, new Uint8Array(4).fill(255), 2, 2)).toEqual(source);
  });
});
