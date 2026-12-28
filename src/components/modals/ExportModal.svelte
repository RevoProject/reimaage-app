<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { exportCanvas, exportDocument, estimateFileSize } from '../../services/exportService';
  import { ui } from '../../stores/ui.svelte';
  import { isValidSize } from '../../services/imageUtils';
  import { X, Link, Unlink } from '@lucide/svelte';

  let filename = $state('export');
  let format = $state<'png' | 'jpeg' | 'webp'>('png');
  let width = $state(editor.canvas.width);
  let height = $state(editor.canvas.height);
  let quality = $state(92);
  let lockAspect = $state(true);
  let aspectRatio = $state(editor.canvas.width / editor.canvas.height);
  let exporting = $state(false);

  $effect(() => {
    if (modals.exportOpen) {
      width = editor.canvas.width;
      height = editor.canvas.height;
      aspectRatio = editor.canvas.width / editor.canvas.height;
      filename = editor.projectName;
      exporting = false;
    }
  });

  let estimatedSize = $derived(estimateFileSize(width, height, format, quality));

  function onWidthInput(e: Event) {
    const v = parseInt((e.target as HTMLInputElement).value) || 0;
    width = v;
    if (lockAspect) height = Math.round(v / aspectRatio);
  }
  function onHeightInput(e: Event) {
    const v = parseInt((e.target as HTMLInputElement).value) || 0;
    height = v;
    if (lockAspect) width = Math.round(v * aspectRatio);
  }

  async function doExport() {
    if (exporting) return;
    exporting = true;
    try {
      await exportCanvas(exportDocument(), { filename, format, width, height, quality, maintainAspect: lockAspect });
      modals.exportOpen = false;
      ui.notify('Image exported.', 'success');
    } catch (err) {
      console.error('Export failed:', err);
      ui.notify(err instanceof Error ? `Export failed: ${err.message}.` : 'Export failed.', 'error');
    } finally {
      exporting = false;
    }
  }

  function close() { modals.exportOpen = false; }
</script>

{#if modals.exportOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Export Image">
      <div class="modal-header">
        <h2>Export Image</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label for="ex-name">File Name</label>
          <input id="ex-name" type="text" bind:value={filename} />
        </div>
        <div class="field">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label id="fmt-label">Format</label>
          <div class="format-row">
            <button class={['fmt-btn', { active: format === 'png' }]} onclick={() => format = 'png'}>PNG</button>
            <button class={['fmt-btn', { active: format === 'jpeg' }]} onclick={() => format = 'jpeg'}>JPG</button>
            <button class={['fmt-btn', { active: format === 'webp' }]} onclick={() => format = 'webp'}>WebP</button>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ex-width">Width</label>
            <input id="ex-width" type="number" min="1" max="16384" value={width} oninput={onWidthInput} />
          </div>
          <button class={['lock-btn', { active: lockAspect }]} onclick={() => lockAspect = !lockAspect}>
            {#if lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
          </button>
          <div class="field">
            <label for="ex-height">Height</label>
            <input id="ex-height" type="number" min="1" max="16384" value={height} oninput={onHeightInput} />
          </div>
        </div>
        {#if format === 'jpeg'}
          <div class="field">
            <label for="ex-quality">Quality: {quality}%</label>
            <input id="ex-quality" type="range" min="1" max="100" value={quality}
              oninput={(e) => quality = parseInt((e.target as HTMLInputElement).value)} />
          </div>
          <p class="format-info">JPG export uses lossy compression. Higher quality = larger file.</p>
        {:else if format === 'webp'}
          <div class="field">
            <label for="ex-quality">Quality: {quality}%</label>
            <input id="ex-quality" type="range" min="1" max="100" value={quality}
              oninput={(e) => quality = parseInt((e.target as HTMLInputElement).value)} />
          </div>
          <p class="format-info">WebP export uses lossy compression. Supports transparency.</p>
        {:else}
          <p class="format-info">PNG export is lossless and preserves transparency.</p>
        {/if}
        <p class="est-size">Estimated size: ~{estimatedSize}</p>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={close}>Cancel</button>
        <button class="btn-primary" onclick={doExport} disabled={exporting || !isValidSize(width, height)}>
          {#if exporting}Exporting...{:else}Export{/if}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 420px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .field input[type="text"], .field input[type="number"] { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 6px 10px; color: var(--text-primary); font-size: 13px; outline: none; }
  .field input:focus { border-color: var(--accent); }
  .field input[type="range"] { width: 100%; }
  .field-row { display: flex; align-items: flex-end; gap: 8px; }
  .field-row .field { flex: 1; }
  .lock-btn { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); background: var(--bg-elevated); border: 1px solid var(--border); font-size: 14px; margin-bottom: 1px; }
  .lock-btn.active { border-color: var(--accent); }
  .format-row { display: flex; gap: 6px; }
  .fmt-btn { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); border: 1px solid var(--border); font-size: 12px; color: var(--text-secondary); }
  .fmt-btn.active { background: var(--accent); color: white; border-color: var(--accent); }
  .format-info { font-size: 11px; color: var(--text-muted); }
  .est-size { font-size: 12px; color: var(--text-secondary); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
  @media (max-width: 480px) {
    .modal { width: calc(100vw - 24px); }
    .modal-body { padding: 12px 16px; }
    .field input[type="text"], .field input[type="number"] { min-height: 44px; font-size: 16px; }
    .format-row { flex-wrap: wrap; }
    .fmt-btn { flex: 1; min-height: 44px; }
  }
</style>
