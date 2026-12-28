import { createCanvasFromImage, loadImageFromFile } from './imageUtils';

/** Everything that opens as a picture. Phones show their gallery because of the first entries. */
export const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/heic,image/heif,image/tiff,image/svg+xml,' +
  '.heic,.heif,.tif,.tiff,.ico,.svg,.pdf,.ai,.cdr,.cdt,.cmx';

export interface OpenedImage {
  canvas: HTMLCanvasElement;
  name: string;
  width: number;
  height: number;
}

/** A failure whose message helps the user. */
export class FormatError extends Error {}

/** Resolves to null when the dialog is closed without a choice. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Every page of the file. Formats are recognised by content, because names are often wrong. */
export async function readPages(file: File): Promise<OpenedImage[]> {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const text = String.fromCharCode(...head);
  const page = (canvas: HTMLCanvasElement, name = file.name): OpenedImage => ({ canvas, name, width: canvas.width, height: canvas.height });
  const pages = (canvases: HTMLCanvasElement[]) => canvases.map((c, i) => page(c, canvases.length > 1 ? `Page ${i + 1}` : file.name));

  if (text.includes('%PDF-')) return pages(await (await import('./formats/pdf')).readPdf(file));
  if (text.startsWith('%!PS') || text.startsWith('\xc5\xd0\xd3\xc6')) {
    throw new FormatError('This file contains only PostScript. In Illustrator, save it again with "Create PDF Compatible File" turned on');
  }
  if (/^(RIFF|RIFX)[\s\S]{4}(CDR|CDT|cdr|cdt|CMX)/.test(text) || (/\.(cdr|cdt|cmx)$/i.test(file.name) && /^(PK|WL)/.test(text))) {
    return pages(await (await import('./formats/corel')).readCorel(file));
  }
  if (/\.(cdr|cdt|cmx)$/i.test(file.name)) throw new FormatError('This is not a CorelDRAW file, or it is damaged');
  if (text.startsWith('II*\0') || text.startsWith('MM\0*')) return pages(await (await import('./formats/tiff')).readTiff(file));
  if (/^[\s\S]{4}ftyp(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(text) && !text.slice(0, 64).includes('avif')) {
    return [page(await (await import('./formats/heic')).readHeic(file))];
  }
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    return [page((await (await import('./svgImporter')).importSvgAsRaster(file)).canvas)];
  }
  return [page(createCanvasFromImage(await loadImageFromFile(file)))];
}

export async function readImage(file: File): Promise<OpenedImage> {
  return { ...(await readPages(file))[0], name: file.name };
}
