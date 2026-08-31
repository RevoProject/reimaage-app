<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from 'lucide-svelte';

  let inputBlack = $state(0);
  let inputMid = $state(128);
  let inputWhite = $state(255);
  let preview = $state(true);
  
  let origBlack = $state(0);
  let origMid = $state(128);
  let origWhite = $state(255);
  let histCanvas: HTMLCanvasElement | undefined = $state();

  $effect(() => {
    if (modals.levelsOpen) {
      const adj = editor.layers.find(l => l.id === editor.activeLayerId)?.adjustments;
      const levels = adj?.levels;
      inputBlack = levels?.inputBlack ?? 0;
      inputMid = levels?.inputMid ?? 128;
      inputWhite = levels?.inputWhite ?? 255;
      origBlack = inputBlack;
      origMid = inputMid;
      origWhite = inputWhite;
      preview = true;
    }
  });

  $effect(() => {
    if (histCanvas && modals.levelsOpen) {
      drawHistogram(histCanvas);
    }
  });

  function drawHistogram(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    
    const activeCanvas = editor.getLayerCanvas(editor.activeLayerId);
    if (!activeCanvas) return;
    
    const srcCtx = activeCanvas.getContext('2d');
    if (!srcCtx) return;
    
    try {
      const imgData = srcCtx.getImageData(0, 0, Math.min(activeCanvas.width, 400), Math.min(activeCanvas.height, 300));
      const d = imgData.data;
      const hist = new Array(256).fill(0);
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.round(0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]);
        hist[lum]++;
      }
      const max = Math.max(...hist, 1);
      
      ctx.fillStyle = '#666';
      for (let i = 0; i < 256; i++) {
        const barH = (hist[i] / max) * (h - 4);
        const x = (i / 255) * w;
        ctx.fillRect(x, h - barH, Math.max(1, w / 256), barH);
      }
      
      const bx = (inputBlack / 255) * w;
      const mx = (inputMid / 255) * w;
      const wx = (inputWhite / 255) * w;
      
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(bx, h); ctx.lineTo(bx - 4, h - 6); ctx.lineTo(bx + 4, h - 6); ctx.fill();
      ctx.fillStyle = '#888';
      ctx.beginPath();
      ctx.moveTo(mx, h); ctx.lineTo(mx - 4, h - 6); ctx.lineTo(mx + 4, h - 6); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(wx, h); ctx.lineTo(wx - 4, h - 6); ctx.lineTo(wx + 4, h - 6); ctx.fill();
    } catch {}
  }

  $effect(() => {
    if (preview && modals.levelsOpen) {
      applyLevels();
    } else if (!preview && modals.levelsOpen) {
      resetLevels();
    }
  });

  function applyLevels() {
    editor.adjustLayer(editor.activeLayerId, 'levels', {
      inputBlack, inputMid, inputWhite,
    });
  }

  function resetLevels() {
    editor.adjustLayer(editor.activeLayerId, 'levels', {
      inputBlack: origBlack, inputMid: origMid, inputWhite: origWhite,
    });
  }

  function handleOk() {
    editor.pushHistory();
    modals.levelsOpen = false;
  }

  function handleCancel() {
    editor.adjustLayer(editor.activeLayerId, 'levels', {
      inputBlack: origBlack, inputMid: origMid, inputWhite: origWhite,
    });
    modals.levelsOpen = false;
  }

  function close() { handleCancel(); }
  function reset() { inputBlack = 0; inputMid = 128; inputWhite = 255; }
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
          <label>Black Point: <span class="val">{inputBlack}</span></label>
          <input type="range" min="0" max="254" value={inputBlack}
            oninput={(e) => inputBlack = parseInt((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label>Midtone (Gamma): <span class="val">{inputMid}</span></label>
          <input type="range" min="1" max="255" value={inputMid}
            oninput={(e) => inputMid = parseInt((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label>White Point: <span class="val">{inputWhite}</span></label>
          <input type="range" min="1" max="255" value={inputWhite}
            oninput={(e) => inputWhite = parseInt((e.target as HTMLInputElement).value)} />
        </div>
        <label class="checkbox-label">
          <input type="checkbox" bind:checked={preview} />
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
