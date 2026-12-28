import UTIF from 'utif2';
import { makeCanvas } from '../../lib/rendering/composite';
import { validateDimensions } from '../imageUtils';

const MAX_PAGES = 30;

export async function readTiff(file: File): Promise<HTMLCanvasElement[]> {
  const buffer = await file.arrayBuffer();
  const out: HTMLCanvasElement[] = [];
  for (const page of UTIF.decode(buffer).slice(0, MAX_PAGES)) {
    // Entries without a size are notes, not pictures.
    const [w, h] = [page.t256, page.t257].map(v => Number((v as number[] | undefined)?.[0]));
    if (!w || !h) continue;
    validateDimensions(w, h);
    UTIF.decodeImage(buffer, page);
    const canvas = makeCanvas(w, h);
    const pixels = new Uint8ClampedArray(UTIF.toRGBA8(page));
    canvas.getContext('2d')!.putImageData(new ImageData(pixels, w, h), 0, 0);
    out.push(canvas);
  }
  if (out.length === 0) throw new Error('No picture in the TIFF file');
  return out;
}
