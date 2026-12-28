/** PDF files, and Illustrator files, which normally contain a PDF. */
import { makeCanvas } from '../../lib/rendering/composite';
import { FormatError } from '../fileService';

const MAX_PAGES = 30;

export async function readPdf(file: File): Promise<HTMLCanvasElement[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
  const port = new pdfjs.PDFWorker({ port: worker as never });
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), worker: port });
  try {
    const pdf = await task.promise;
    const out: HTMLCanvasElement[] = [];
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
      const page = await pdf.getPage(n);
      const size = page.getViewport({ scale: 1 });
      // 300 dpi like a print, but at least 2000 pixels and never so large that it becomes slow.
      const long = Math.max(size.width, size.height);
      const viewport = page.getViewport({ scale: Math.min(Math.max(300 / 72, 2000 / long), 6000 / long) });
      const canvas = makeCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      // The library would otherwise create a context without transparency.
      canvas.getContext('2d');
      await page.render({ canvas, viewport, background: 'rgba(0,0,0,0)' }).promise;
      out.push(canvas);
      page.cleanup();
    }
    if (out.length === 0) throw new FormatError('The file has no pages');
    return out;
  } catch (err) {
    if ((err as Error)?.name === 'PasswordException') throw new FormatError('The file is protected with a password');
    throw err;
  } finally {
    await task.destroy();
    port.destroy();
    worker.terminate();
  }
}
