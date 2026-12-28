/** Reads only the finished picture of a PSD file, for colour modes whose layers cannot be read. */
import { labToRgb } from '../lib/photoshopColor';
import { makeCanvas } from '../lib/rendering/composite';
import { validateDimensions } from './imageUtils';

const NAMES: Record<number, string> = { 7: 'Multichannel', 8: 'Duotone', 9: 'Lab' };

/** Null when the file is in a colour mode whose layers can be read, or is not a PSD file at all. */
export function readFlatPsd(buffer: ArrayBuffer): { mode: string; canvas: HTMLCanvasElement } | null {
  const view = new DataView(buffer);
  if (buffer.byteLength < 40 || view.getUint32(0) !== 0x38425053) return null;
  const large = view.getUint16(4) === 2, channels = view.getUint16(12), height = view.getUint32(14), width = view.getUint32(18);
  const depth = view.getUint16(22), mode = view.getUint16(24);
  const name = NAMES[mode];
  if (!name) return null;
  if (depth !== 8 && depth !== 16) throw new Error(`${name} files with ${depth} bits per channel are not supported`);
  validateDimensions(width, height);

  let at = 26;
  at += 4 + view.getUint32(at); // colour table
  at += 4 + view.getUint32(at); // resources
  at += large ? 8 + Number(view.getBigUint64(at)) : 4 + view.getUint32(at); // layers
  const compression = view.getUint16(at);
  at += 2;
  const bytes = depth / 8, row = width * bytes, wanted = Math.min(channels, mode === 8 ? 1 : 4);
  const planes: Uint8Array[] = [];
  if (compression === 0) {
    for (let c = 0; c < wanted; c++) planes.push(new Uint8Array(buffer, at + c * row * height, row * height));
  } else if (compression === 1) {
    let data = at + channels * height * (large ? 4 : 2);
    for (let c = 0; c < wanted; c++) {
      const plane = new Uint8Array(row * height);
      for (let y = 0; y < height; y++) {
        const line = c * height + y;
        const end = data + (large ? view.getUint32(at + line * 4) : view.getUint16(at + line * 2));
        let to = y * row;
        const stop = to + row;
        while (data < end && to < stop) {
          const n = view.getInt8(data++);
          if (n >= 0) { for (let i = 0; i <= n && to < stop; i++) plane[to++] = view.getUint8(data++); }
          else if (n !== -128) { plane.fill(view.getUint8(data++), to, Math.min(stop, to + 1 - n)); to += 1 - n; }
        }
        data = end;
      }
      planes.push(plane);
    }
  } else {
    throw new Error(`This ${name} file is compressed in an unsupported way`);
  }

  const canvas = makeCanvas(width, height), ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height), out = image.data;
  // Only the upper byte of 16-bit values is needed.
  const value = (c: number, i: number) => planes[c]?.[i * bytes] ?? 255;
  for (let i = 0; i < width * height; i++) {
    let rgb: number[];
    if (mode === 9) rgb = labToRgb((value(0, i) / 255) * 100, value(1, i) - 128, value(2, i) - 128);
    else if (mode === 8) rgb = [value(0, i), value(0, i), value(0, i)];
    else { const k = value(3, i) / 255; rgb = [value(0, i) * k, value(1, i) * k, value(2, i) * k]; } // inks: cyan, magenta, yellow, black
    out.set([...rgb, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  return { mode: name, canvas };
}
