<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { untrack } from 'svelte';
  import { startAdjustment, type AdjustmentSession } from '../../services/effectSession';
  import { modals } from '../../stores/modals.svelte';
  import { makeCanvas } from '../../lib/rendering/composite';
  import { X } from '@lucide/svelte';

  let inputBlack = $state(0);
  let inputMid = $state(128);
  let inputWhite = $state(255);
  let histCanvas: HTMLCanvasElement | undefined = $state();

  let preview = $state(true);
  let session: AdjustmentSession | null = null;

  $effect(() => {
    if (!modals.levelsOpen) return;
    untrack(() => {
      session = startAdjustment('Levels');
      const adj = session.original;
      inputBlack = adj.levels?.inputBlack ?? 0;
      inputMid = adj.levels?.inputMid ?? 128;
      inputWhite = adj.levels?.inputWhite ?? 255;
      preview = true;
    });
    return () => { session = null; };
  });

  const values = () => ({ levels: { inputBlack, inputMid, inputWhite } });

  function update() {
    if (preview) session?.set(values());
    else session?.reset();
  }

  function handleOk() {
    if (!preview) session?.set(values());
    session?.commit();
    modals.levelsOpen = false;
  }

  function handleCancel() {
    session?.cancel();
    modals.levelsOpen = false;
  }

  function close() { handleCancel(); }

  function reset() { inputBlack = 0; inputMid = 128; inputWhite = 255; update(); }

  function setBlack(value: number) { inputBlack = Math.min(value, inputWhite - 1); update(); }
  function setMid(value: number) { inputMid = value; update(); }
  function setWhite(value: number) { inputWhite = Math.max(value, inputBlack + 1); update(); }

  /** Brightness distribution of the layer's own pixels; does not change while the dialog is open. */
  const histogram = $derived.by(() => {
    const source = modals.levelsOpen ? editor.getLayerCanvas(editor.activeLayerId) : undefined;
    const hist = new Array<number>(256).fill(0);
    if (!source) return hist;
    const scale = Math.min(1, 512 / Math.max(source.width, source.height));
    const sample = makeCanvas(source.width * scale, source.height * scale);
    const ctx = sample.getContext('2d')!;
    ctx.drawImage(source, 0, 0, sample.width, sample.height);
    const d = ctx.getImageData(0, 0, sample.width, sample.height).data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0) hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
    }
    return hist;
  });

  $effect(() => { if (histCanvas) drawHistogram(histCanvas); });

  function drawHistogram(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    
    const max = Math.max(...histogram, 1);
    ctx.fillStyle = '#666';
    for (let i = 0; i < 256; i++) {
      const barH = (histogram[i] / max) * (h - 4);
      ctx.fillRect((i / 255) * w, h - barH, Math.max(1, w / 256), barH);
    }

    const marker = (value: number, color: string) => {
      const x = (value / 255) * w;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, h); ctx.lineTo(x - 4, h - 6); ctx.lineTo(x + 4, h - 6); ctx.fill();
    };
    marker(inputBlack, '#000');
    marker(inputBlack + (inputMid / 256) * (inputWhite - inputBlack), '#888');
    marker(inputWhite, '#fff');
  }
</script>

{#if modals.levelsOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Levels">
      <div class="modal-header">
        <h2>Levels</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="histogram-wrap">
          <canvas bind:this={histCanvas} width={240} height={80}></canvas>
        </div>
        <div class="field">
          <label for="levels-black">Black Point: <span class="val">{inputBlack}</span></label>
          <input id="levels-black" type="range" min="0" max="254" value={inputBlack}
            oninput={(e) => { setBlack(parseInt(e.currentTarget.value)); e.currentTarget.value = String(inputBlack); }} />
        </div>
        <div class="field">
          <label for="levels-mid">Midtone (Gamma): <span class="val">{inputMid}</span></label>
          <input id="levels-mid" type="range" min="1" max="255" value={inputMid}
            oninput={(e) => { setMid(parseInt(e.currentTarget.value)); e.currentTarget.value = String(inputMid); }} />
        </div>
        <div class="field">
          <label for="levels-white">White Point: <span class="val">{inputWhite}</span></label>
          <input id="levels-white" type="range" min="1" max="255" value={inputWhite}
            oninput={(e) => { setWhite(parseInt(e.currentTarget.value)); e.currentTarget.value = String(inputWhite); }} />
        </div>
        <label class="checkbox-label">
          <input type="checkbox" checked={preview} onchange={(e) => { preview = e.currentTarget.checked; update(); }} />
          Preview
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn-reset" onclick={reset}>Reset</button>
        <button class="btn-cancel" onclick={handleCancel}>Cancel</button>
        <button class="btn-primary" onclick={handleOk}>OK</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 320px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .histogram-wrap { background: var(--bg-secondary); border-radius: var(--radius-sm); padding: 4px; }
  .histogram-wrap canvas { width: 100%; height: 80px; display: block; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .val { color: var(--text-primary); font-weight: 500; }
  .field input[type="range"] { width: 100%; }
  .checkbox-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
  .checkbox-label input[type="checkbox"] { accent-color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-reset { padding: 6px 12px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; margin-right: auto; }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
</style>
