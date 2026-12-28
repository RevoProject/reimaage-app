/** Writers for picture formats that browsers cannot produce themselves. */
import { makeCanvas } from '../../lib/rendering/composite';
import { canvasToBlob } from '../imageUtils';

const pixelsOf = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
const isOpaque = (d: Uint8ClampedArray) => { for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return false; return true; };

/** zlib, built into browsers. */
async function deflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function writeGif(canvas: HTMLCanvasElement): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const d = pixelsOf(canvas), opaque = isOpaque(d);
  // GIF pixels are either visible or not.
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 128) d.fill(0, i, i + 4); else d[i + 3] = 255;
  const format = opaque ? 'rgb565' : 'rgba4444';
  const palette = quantize(d, 256, { format, oneBitAlpha: !opaque });
  const gif = GIFEncoder();
  const transparentIndex = palette.findIndex(c => c[3] === 0);
  gif.writeFrame(applyPalette(d, palette, format), canvas.width, canvas.height, { palette, transparent: transparentIndex >= 0, transparentIndex: Math.max(0, transparentIndex) });
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

/** 24 bits, or 32 bits with a version 4 header when something is transparent. */
export function writeBmp(canvas: HTMLCanvasElement): Blob {
  const { width: w, height: h } = canvas, d = pixelsOf(canvas), opaque = isOpaque(d);
  const bytes = opaque ? 3 : 4, row = Math.ceil((w * bytes) / 4) * 4, header = opaque ? 40 : 108, start = 14 + header;
  const out = new Uint8Array(start + row * h), v = new DataView(out.buffer);
  out.set([0x42, 0x4d]);
  v.setUint32(2, out.length, true); v.setUint32(10, start, true); v.setUint32(14, header, true);
  v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, bytes * 8, true);
  v.setUint32(34, row * h, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  if (!opaque) {
    v.setUint32(30, 3, true);
    [0xff0000, 0xff00, 0xff, 0xff000000].forEach((mask, i) => v.setUint32(54 + i * 4, mask, true));
    v.setUint32(70, 0x73524742, true); // sRGB
  }
  for (let y = 0; y < h; y++) {
    let to = start + (h - 1 - y) * row;
    for (let i = y * w * 4; i < (y + 1) * w * 4; i += 4, to += bytes) {
      out[to] = d[i + 2]; out[to + 1] = d[i + 1]; out[to + 2] = d[i];
      if (!opaque) out[to + 3] = d[i + 3];
    }
  }
  return new Blob([out], { type: 'image/bmp' });
}

/** One compressed strip, with transparency when there is any. */
export async function writeTiff(canvas: HTMLCanvasElement): Promise<Blob> {
  const { width: w, height: h } = canvas, d = pixelsOf(canvas), samples = isOpaque(d) ? 3 : 4;
  const raw = new Uint8Array(w * h * samples);
  for (let i = 0, to = 0; i < d.length; i += 4) for (let c = 0; c < samples; c++) raw[to++] = d[i + c];
  const data = await deflate(raw);
  const entries: [tag: number, type: number, count: number, value: number][] = [
    [256, 4, 1, w], [257, 4, 1, h], [258, 3, samples, 0], [259, 3, 1, 8], [262, 3, 1, 2], [273, 4, 1, 0], [277, 3, 1, samples], [278, 4, 1, h],
    [279, 4, 1, data.length], [282, 5, 1, 0], [283, 5, 1, 0], [284, 3, 1, 1], [296, 3, 1, 2], ...(samples === 4 ? [[338, 3, 1, 2] as [number, number, number, number]] : []),
  ];
  const extra = 8 + 2 + entries.length * 12 + 4, bits = extra, resolution = extra + 8, start = resolution + 8;
  const head = new DataView(new ArrayBuffer(start));
  head.setUint16(0, 0x4949); head.setUint16(2, 42, true); head.setUint32(4, 8, true); head.setUint16(8, entries.length, true);
  entries.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    head.setUint16(at, tag, true); head.setUint16(at + 2, type, true); head.setUint32(at + 4, count, true);
    const v = tag === 258 ? bits : tag === 273 ? start : type === 5 ? resolution : value;
    if (type === 3 && count === 1) head.setUint16(at + 8, v, true); else head.setUint32(at + 8, v, true);
  });
  for (let i = 0; i < 4; i++) head.setUint16(bits + i * 2, 8, true);
  head.setUint32(resolution, 72, true); head.setUint32(resolution + 4, 1, true);
  return new Blob([head.buffer, data], { type: 'image/tiff' });
}

/** The usual icon sizes, none larger than the picture. */
export async function writeIco(canvas: HTMLCanvasElement): Promise<Blob> {
  const long = Math.max(canvas.width, canvas.height);
  const sizes = [16, 24, 32, 48, 64, 128, 256].filter((s, i) => i === 0 || s <= long);
  const images = await Promise.all(sizes.map(async s => {
    const c = makeCanvas(s, s), ctx = c.getContext('2d')!, k = s / long;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, (s - canvas.width * k) / 2, (s - canvas.height * k) / 2, canvas.width * k, canvas.height * k);
    return canvasToBlob(c, 'image/png');
  }));
  const head = new DataView(new ArrayBuffer(6 + 16 * sizes.length));
  head.setUint16(2, 1, true); head.setUint16(4, sizes.length, true);
  let at = head.byteLength;
  sizes.forEach((s, i) => {
    const e = 6 + i * 16;
    head.setUint8(e, s % 256); head.setUint8(e + 1, s % 256);
    head.setUint16(e + 4, 1, true); head.setUint16(e + 6, 32, true);
    head.setUint32(e + 8, images[i].size, true); head.setUint32(e + 12, at, true);
    at += images[i].size;
  });
  return new Blob([head.buffer, ...images], { type: 'image/x-icon' });
}

/** One page with the picture, lossless and with transparency. */
export async function writePdf(canvas: HTMLCanvasElement): Promise<Blob> {
  const { width: w, height: h } = canvas, d = pixelsOf(canvas), opaque = isOpaque(d);
  const rgb = new Uint8Array(w * h * 3), alpha = new Uint8Array(opaque ? 0 : w * h);
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    rgb[n * 3] = d[i]; rgb[n * 3 + 1] = d[i + 1]; rgb[n * 3 + 2] = d[i + 2];
    if (!opaque) alpha[n] = d[i + 3];
  }
  const [colors, mask] = await Promise.all([deflate(rgb), opaque ? null : deflate(alpha)]);
  // 96 pixels per inch; PDF pages end at 14400 points.
  const k = Math.min(0.75, 14400 / Math.max(w, h)), pw = (w * k).toFixed(2), ph = (h * k).toFixed(2);
  const picture = (space: string, length: number, more = '') =>
    `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /${space} /BitsPerComponent 8 /Filter /FlateDecode /Length ${length}${more} >>`;
  const paint = `q ${pw} 0 0 ${ph} 0 0 cm /Im Do Q`;
  const objects: [string, (Uint8Array<ArrayBuffer> | string)?][] = [
    ['<< /Type /Catalog /Pages 2 0 R >>'], ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>`],
    [`<< /Length ${paint.length} >>`, paint], [picture('DeviceRGB', colors.length, mask ? ' /SMask 6 0 R' : ''), colors],
  ];
  if (mask) objects.push([picture('DeviceGray', mask.length), mask]);
  const parts: BlobPart[] = ['%PDF-1.4\n'];
  const offsets: number[] = [];
  let at = 9;
  const add = (p: string | Uint8Array<ArrayBuffer>) => { parts.push(p); at += p.length; };
  objects.forEach(([dictionary, stream], i) => {
    offsets.push(at);
    add(`${i + 1} 0 obj\n${dictionary}\n`);
    if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
    add('endobj\n');
  });
  const table = at;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/** The picture inside an SVG file; it stays made of pixels. */
export async function writeSvg(canvas: HTMLCanvasElement): Promise<Blob> {
  const { width: w, height: h } = canvas;
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${canvas.toDataURL('image/png')}"/></svg>`], { type: 'image/svg+xml' });
}
