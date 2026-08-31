let dirty = false;
let rafId: number | null = null;
let renderCallback: (() => void) | null = null;

export function setRenderCallback(cb: () => void): void {
  renderCallback = cb;
}

export function markDirty(): void {
  dirty = true;
  if (rafId === null && renderCallback) {
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (dirty && renderCallback) {
        dirty = false;
        renderCallback();
      }
    });
  }
}

export function cancelPendingRender(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  dirty = false;
}

export function isDirty(): boolean {
  return dirty;
}
