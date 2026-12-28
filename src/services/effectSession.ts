/** Live preview of an adjustment or filter: nothing enters the history until commit(). */
import type { Adjustments, HistoryEntry } from '../types/editor';
import type { FilterName, FilterParams } from '../lib/pixels';
import { cancelJobs, JobCancelled, runWorkerJob } from '../lib/workers/workerClient';
import { cloneCanvas, makeCanvas } from '../lib/rendering/composite';
import { editor } from '../stores/editor.svelte';

/** State from before a new adjustment layer whose dialog is about to open. */
let fresh: { id: string; before: HistoryEntry } | null = null;

/** Adds an adjustment layer. Cancelling the dialog that opens next takes the layer away again. */
export function createAdjustmentLayer(kind: string, name: string) {
  const before = editor.captureState(`${name} Layer`);
  editor.addAdjustmentLayer(kind, name);
  fresh = { id: editor.activeLayerId, before };
}

export function startAdjustment(label: string) {
  const id = editor.activeLayerId;
  const created = fresh?.id === id ? fresh.before : null;
  fresh = null;
  const before = editor.captureState(label);
  const original: Partial<Adjustments> = editor.activeLayer?.adjustments ?? {};
  let changed = false;
  return {
    original,
    set(patch: Partial<Adjustments>) { changed = true; editor.setAdjustments(id, patch); },
    reset() { changed = false; editor.restoreState(before); },
    commit() { if (created || changed) editor.commitHistory(created ?? before); },
    cancel() { editor.restoreState(created ?? before); },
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
      cancelJobs('filter');
      let result;
      try {
        result = await runWorkerJob<Uint8ClampedArray<ArrayBuffer>>('filter', { name, pixels, width, height, params });
      } catch (err) {
        if (err instanceof JobCancelled) return false;
        throw err;
      }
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
    reset() { latest++; cancelJobs('filter'); editor.restoreState(before); },
    commit() { closed = true; editor.commitHistory(before); },
    cancel() { closed = true; cancelJobs('filter'); editor.restoreState(before); },
  };
}
export type FilterSession = ReturnType<typeof startFilter>;
