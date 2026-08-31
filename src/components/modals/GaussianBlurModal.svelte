<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from 'lucide-svelte';

  let radius = $state(1);
  let preview = $state(true);

  let originalImage = $state<HTMLImageElement | null>(null);

  $effect(() => {
    if (modals.gaussianBlurOpen) {
      radius = 1;
      preview = true;
      originalImage = editor.canvasImage;
    }
  });

  $effect(() => {
    if (preview && originalImage && modals.gaussianBlurOpen) {
      applyPreview();
    } else if (!preview && modals.gaussianBlurOpen) {
      editor.canvasImage = originalImage;
    }
  });

  function boxBlur(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number) {
    const area = (2 * r + 1) * (2 * r + 1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let rSum = 0, gSum = 0, bSum = 0, aSum = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const px = Math.min(w - 1, Math.max(0, x + dx));
            const py = Math.min(h - 1, Math.max(0, y + dy));
            const idx = (py * w + px) * 4;
            rSum += src[idx];
            gSum += src[idx + 1];
            bSum += src[idx + 2];
            aSum += src[idx + 3];
          }
        }
        const idx = (y * w + x) * 4;
        dst[idx] = rSum / area;
        dst[idx + 1] = gSum / area;
        dst[idx + 2] = bSum / area;
        dst[idx + 3] = aSum / area;
      }
    }
  }

  function applyBoxBlur(canvas: HTMLCanvasElement, r: number): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0);
    const w = out.width;
    const h = out.height;
    const imageData = ctx.getImageData(0, 0, w, h);
    const passes = Math.max(1, Math.round(r));
    const pixR = Math.max(1, Math.floor(r / passes));
    let src = new Uint8ClampedArray(imageData.data);
    let dst = new Uint8ClampedArray(src.length);
    for (let p = 0; p < passes; p++) {
      boxBlur(src, dst, w, h, pixR);
      [src, dst] = [dst, src];
    }
    const outData = ctx.createImageData(w, h);
    outData.data.set(src);
    ctx.putImageData(outData, 0, 0);
    return out;
  }

  function applyPreview() {
    if (!originalImage) return;
    const canvas = document.createElement('canvas');
    canvas.width = editor.canvas.width;
    canvas.height = editor.canvas.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(originalImage, 0, 0, editor.canvas.width, editor.canvas.height);
    if (radius > 0) {
      const result = applyBoxBlur(canvas, Math.round(radius));
      const img = new Image();
      img.src = result.toDataURL();
      editor.canvasImage = img;
    } else {
      editor.canvasImage = originalImage;
    }
  }

  function handleOk() {
    if (!originalImage) { modals.gaussianBlurOpen = false; return; }
    const canvas = document.createElement('canvas');
    canvas.width = editor.canvas.width;
    canvas.height = editor.canvas.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(originalImage, 0, 0, editor.canvas.width, editor.canvas.height);
    if (radius > 0) {
      const result = applyBoxBlur(canvas, Math.round(radius));
      const img = new Image();
      img.src = result.toDataURL();
      editor.canvasImage = img;
    }
    modals.gaussianBlurOpen = false;
  }

  function handleCancel() {
    editor.canvasImage = originalImage;
    modals.gaussianBlurOpen = false;
  }

  function close() { handleCancel(); }
</script>

{#if modals.gaussianBlurOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Gaussian Blur">
      <div class="modal-header">
        <h2>Gaussian Blur</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label>Radius: {radius.toFixed(1)}</label>
          <input type="range" min="0.1" max="20" step="0.1" value={radius}
            oninput={(e) => radius = parseFloat((e.target as HTMLInputElement).value)} />
        </div>
        <label class="checkbox-label">
          <input type="checkbox" bind:checked={preview} />
          Preview
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={handleCancel}>Cancel</button>
        <button class="btn-primary" onclick={handleOk}>OK</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 380px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .field input[type="range"] { width: 100%; }
  .checkbox-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
  .checkbox-label input[type="checkbox"] { accent-color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
</style>
