<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from 'lucide-svelte';

  let hue = $state(0);
  let saturation = $state(0);
  let lightness = $state(0);
  let preview = $state(true);
  
  let originalHue = $state(0);
  let originalSat = $state(0);
  let originalLight = $state(0);

  $effect(() => {
    if (modals.hueSatOpen) {
      const adj = editor.layers.find(l => l.id === editor.activeLayerId)?.adjustments;
      hue = adj?.hue ?? 0;
      saturation = adj?.saturation ?? 0;
      lightness = adj?.lightness ?? 0;
      originalHue = hue;
      originalSat = saturation;
      originalLight = lightness;
      preview = true;
    }
  });

  $effect(() => {
    if (preview && modals.hueSatOpen) {
      editor.adjustLayer(editor.activeLayerId, 'hue', hue);
      editor.adjustLayer(editor.activeLayerId, 'saturation', saturation);
      editor.adjustLayer(editor.activeLayerId, 'lightness', lightness);
    } else if (!preview && modals.hueSatOpen) {
      editor.adjustLayer(editor.activeLayerId, 'hue', originalHue);
      editor.adjustLayer(editor.activeLayerId, 'saturation', originalSat);
      editor.adjustLayer(editor.activeLayerId, 'lightness', originalLight);
    }
  });

  function handleOk() {
    editor.pushHistory();
    modals.hueSatOpen = false;
  }

  function handleCancel() {
    editor.adjustLayer(editor.activeLayerId, 'hue', originalHue);
    editor.adjustLayer(editor.activeLayerId, 'saturation', originalSat);
    editor.adjustLayer(editor.activeLayerId, 'lightness', originalLight);
    modals.hueSatOpen = false;
  }

  function close() { handleCancel(); }

  function reset() { hue = 0; saturation = 0; lightness = 0; }
</script>

{#if modals.hueSatOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Hue/Saturation">
      <div class="modal-header">
        <h2>Hue / Saturation</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label>Hue: <span class="val">{hue}°</span></label>
          <input type="range" min="-180" max="180" value={hue}
            oninput={(e) => hue = parseInt((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label>Saturation: <span class="val">{saturation}</span></label>
          <input type="range" min="-100" max="100" value={saturation}
            oninput={(e) => saturation = parseInt((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label>Lightness: <span class="val">{lightness}</span></label>
          <input type="range" min="-100" max="100" value={lightness}
            oninput={(e) => lightness = parseInt((e.target as HTMLInputElement).value)} />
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
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 380px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .val { color: var(--text-primary); font-weight: 500; }
  .field input[type="range"] { width: 100%; }
  .checkbox-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
  .checkbox-label input[type="checkbox"] { accent-color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-reset { padding: 6px 12px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; margin-right: auto; }
  .btn-reset:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
</style>
