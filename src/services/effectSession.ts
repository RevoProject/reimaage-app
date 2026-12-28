/** Live preview of an adjustment or filter: nothing enters the history until commit(). */
import type { Adjustments } from '../types/editor';
import type { FilterName, FilterParams } from '../lib/pixels';
import { runWorkerJob } from '../lib/workers/workerClient';
import { cloneCanvas, makeCanvas } from '../lib/rendering/composite';
import { editor } from '../stores/editor.svelte';

export function startAdjustment(label: string) {
  const id = editor.activeLayerId;
  const before = editor.captureState(label);
  const original: Partial<Adjustments> = editor.activeLayer?.adjustments ?? {};
  let changed = false;
  return {
    original,
    set(patch: Partial<Adjustments>) { changed = true; editor.setAdjustments(id, patch); },
    reset() { changed = false; editor.restoreState(before); },
    commit() { if (changed) editor.commitHistory(before); },
    cancel() { editor.restoreState(before); },
  };
}
export type AdjustmentSession = ReturnType<typeof startAdjustment>;

export function startFilter(label: string) {
  const id = editor.activeLayerId;
  const before = editor.captureState(label);
  const layer = editor.activeLayer!;
  const base = editor.getLayerCanvas(id)!;
  const { width, height } = base;
  const pixels = base.getContext('2d')!.getImageData(0, 0, width, height).data;
  const mask = editor.selection.mask;
  let latest = 0;
  let closed = false;

  return {
    /** Resolves to false when a newer call or closing the dialog made this result obsolete. */
    async apply(name: FilterName, params: FilterParams): Promise<boolean> {
      const run = ++latest;
      const result = await runWorkerJob<Uint8ClampedArray<ArrayBuffer>>('filter', { name, pixels, width, height, params });
      if (run !== latest || closed) return false;
      const out = makeCanvas(width, height);
      const ctx = out.getContext('2d')!;
      ctx.putImageData(new ImageData(result, width, height), 0, 0);
      if (mask) {
        // Mix the result with the original according to the selection.
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(mask, -layer.x, -layer.y);
        const rest = cloneCanvas(base);
        const r = rest.getContext('2d')!;
        r.globalCompositeOperation = 'destination-out';
        r.drawImage(mask, -layer.x, -layer.y);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(rest, 0, 0);
      }
      editor.setLayerCanvas(id, out);
      return true;
    },
    reset() { latest++; editor.restoreState(before); },
    commit() { closed = true; editor.commitHistory(before); },
    cancel() { closed = true; editor.restoreState(before); },
  };
}
export type FilterSession = ReturnType<typeof startFilter>;
