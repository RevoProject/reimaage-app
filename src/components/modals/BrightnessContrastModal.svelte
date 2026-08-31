<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from 'lucide-svelte';

  let brightness = $state(0);
  let contrast = $state(0);
  let preview = $state(true);
  
  let originalBrightness = $state(0);
  let originalContrast = $state(0);

  $effect(() => {
    if (modals.brightnessOpen) {
      const adj = editor.layers.find(l => l.id === editor.activeLayerId)?.adjustments;
      brightness = adj?.brightness ?? 0;
      contrast = adj?.contrast ?? 0;
      originalBrightness = brightness;
      originalContrast = contrast;
      preview = true;
    }
  });

  $effect(() => {
    if (preview && modals.brightnessOpen) {
      editor.adjustLayer(editor.activeLayerId, 'brightness', brightness);
      editor.adjustLayer(editor.activeLayerId, 'contrast', contrast);
    } else if (!preview && modals.brightnessOpen) {
      editor.adjustLayer(editor.activeLayerId, 'brightness', originalBrightness);
      editor.adjustLayer(editor.activeLayerId, 'contrast', originalContrast);
    }
  });

  function handleOk() {
    editor.pushHistory();
    modals.brightnessOpen = false;
  }

  function handleCancel() {
    editor.adjustLayer(editor.activeLayerId, 'brightness', originalBrightness);
    editor.adjustLayer(editor.activeLayerId, 'contrast', originalContrast);
    modals.brightnessOpen = false;
  }

  function close() { handleCancel(); }

  function reset() {
    brightness = 0;
    contrast = 0;
  }
</script>

{#if modals.brightnessOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Brightness/Contrast">
      <div class="modal-header">
        <h2>Brightness / Contrast</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label>Brightness: <span class="val">{brightness}</span></label>
          <input type="range" min="-100" max="100" value={brightness}
            oninput={(e) => { brightness = parseInt((e.target as HTMLInputElement).value); }} />
        </div>
        <div class="field">
          <label>Contrast: <span class="val">{contrast}</span></label>
          <input type="range" min="-100" max="100" value={contrast}
            oninput={(e) => { contrast = parseInt((e.target as HTMLInputElement).value); }} />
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
