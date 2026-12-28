/** Photos from iPhones. Safari reads them itself, other browsers need a decoder. */
import { makeCanvas } from '../../lib/rendering/composite';
import { createCanvasFromImage, loadImageFromFile, validateDimensions } from '../imageUtils';

export async function readHeic(file: File): Promise<HTMLCanvasElement> {
  try { return createCanvasFromImage(await loadImageFromFile(file)); } catch { /* the usual case outside Safari */ }
  const { default: libheif } = await import('libheif-js/wasm-bundle');
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
  const image = images.find(i => i.is_primary()) ?? images[0];
  if (!image) throw new Error('No picture in the HEIC file');
  try {
    const width = image.get_width(), height = image.get_height();
    validateDimensions(width, height);
    const canvas = makeCanvas(width, height), ctx = canvas.getContext('2d')!;
    const pixels = ctx.createImageData(width, height);
    await new Promise<void>((resolve, reject) => image.display(pixels, done => (done ? resolve() : reject(new Error('HEIC decoding failed')))));
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  } finally {
    images.forEach(i => i.free());
  }
}
