/** CorelDRAW files, read by libcdr in a worker. Nothing leaves the computer. */
import { createBrowserCorelRuntime } from '@svgsketch/corel/browser';
import { FormatError } from '../fileService';
import { createCanvasFromImage, loadImageFromFile } from '../imageUtils';
import { ui } from '../../stores/ui.svelte';
import { importSvgAsRaster } from '../svgImporter';

const MAX_PAGES = 30;

/** Files since version X4 are ZIP archives with a preview picture inside. */
async function readPreview(file: File): Promise<HTMLCanvasElement | null> {
  const bytes = new Uint8Array(await file.arrayBuffer()), v = new DataView(bytes.buffer);
  let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  let at = v.getUint32(end + 16, true), best: { method: number; start: number; packed: number; size: number } | null = null;
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const length = v.getUint16(at + 28, true), name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + length));
    const size = v.getUint32(at + 24, true), header = v.getUint32(at + 42, true);
    if (/(thumbnails|previews)\/[^/]+\.(bmp|png|jpe?g)$/i.test(name) && size > (best?.size ?? 0) && size < 100_000_000) {
      best = { method: v.getUint16(at + 10, true), start: header + 30 + v.getUint16(header + 26, true) + v.getUint16(header + 28, true), packed: v.getUint32(at + 20, true), size };
    }
    at += 46 + length + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  if (!best) return null;
  const data = new Blob([bytes.subarray(best.start, best.start + best.packed)]);
  const picture = best.method === 0 ? data : await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  return createCanvasFromImage(await loadImageFromFile(new File([picture], 'preview')));
}

export async function readCorel(file: File): Promise<HTMLCanvasElement[]> {
  const runtime = createBrowserCorelRuntime({ createWorker: () => new Worker(new URL('./corelWorker.ts', import.meta.url), { type: 'module' }) });
  const result = await runtime.convert(new Uint8Array(await file.arrayBuffer()), {}).catch(err => { console.error(err); return null; });
  if (!result || result.error || result.pages.length === 0) {
    const preview = await readPreview(file).catch(() => null);
    if (!preview) throw new FormatError('This version of CorelDRAW files cannot be read. Exporting it from CorelDRAW as PDF or SVG helps');
    ui.notify('This CorelDRAW file could not be read, so only its small preview was opened. Exporting it from CorelDRAW as PDF or SVG keeps the quality.', 'info');
    return [preview];
  }
  const out: HTMLCanvasElement[] = [];
  for (const svg of result.pages.slice(0, MAX_PAGES)) {
    out.push((await importSvgAsRaster(new File([svg], 'page.svg', { type: 'image/svg+xml' }), 2000)).canvas);
  }
  return out;
}
