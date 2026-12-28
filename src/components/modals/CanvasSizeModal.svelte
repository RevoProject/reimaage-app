<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { isValidSize } from '../../services/imageUtils';
  import { X, Link, Unlink, Square } from '@lucide/svelte';

  let width = $state(editor.canvas.width);
  let height = $state(editor.canvas.height);
  let lockAspect = $state(false);
  let aspectRatio = $state(editor.canvas.width / editor.canvas.height);
  let anchor = $state(4);

  $effect(() => {
    if (modals.canvasSizeOpen) {
      width = editor.canvas.width;
      height = editor.canvas.height;
      aspectRatio = editor.canvas.width / editor.canvas.height;
      anchor = 4;
    }
  });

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

  const valid = $derived(isValidSize(width, height));

  function apply() {
    if (!valid) return;
    if (width !== editor.canvas.width || height !== editor.canvas.height) editor.resizeCanvas(width, height, anchor);
    modals.canvasSizeOpen = false;
  }

  function close() {
    modals.canvasSizeOpen = false;
  }
</script>

{#if modals.canvasSizeOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Canvas Size">
      <div class="modal-header">
        <h2>Canvas Size</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <p class="info">Current: {editor.canvas.width} × {editor.canvas.height} px</p>
        <div class="field-row">
          <div class="field">
            <label for="cs-width">Width</label>
            <input id="cs-width" type="number" min="1" max="16384" value={width} oninput={onWidthInput} />
          </div>
          <button class={['lock-btn', { active: lockAspect }]} onclick={() => lockAspect = !lockAspect}>
            {#if lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
          </button>
          <div class="field">
            <label for="cs-height">Height</label>
            <input id="cs-height" type="number" min="1" max="16384" value={height} oninput={onHeightInput} />
          </div>
        </div>
        <p class="unit">Pixels</p>
        <div class="anchor-section">
          <div class="anchor-label" id="canvas-anchor-label">Anchor</div>
          <div class="anchor-grid" role="group" aria-labelledby="canvas-anchor-label">
            {#each Array(9) as _, i}
              <button
                class={['anchor-cell', { active: anchor === i }]}
                aria-label="Keep the {['top left', 'top', 'top right', 'left', 'center', 'right', 'bottom left', 'bottom', 'bottom right'][i]} in place"
                onclick={() => anchor = i}
              >
                {#if anchor === i}
                  <Square size={10} />
                {/if}
              </button>
            {/each}
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={close}>Cancel</button>
        <button class="btn-primary" onclick={apply} disabled={!valid}>Apply</button>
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
  .info { font-size: 12px; color: var(--text-muted); }
  .field { display: flex; flex-direction: column; gap: 4px; flex: 1; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .field input { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 6px 10px; color: var(--text-primary); font-size: 13px; outline: none; }
  .field input:focus { border-color: var(--accent); }
  .field-row { display: flex; align-items: flex-end; gap: 8px; }
  .lock-btn { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); background: var(--bg-elevated); border: 1px solid var(--border); font-size: 14px; margin-bottom: 1px; }
  .lock-btn.active { border-color: var(--accent); }
  .unit { font-size: 11px; color: var(--text-muted); }
  .anchor-section { display: flex; flex-direction: column; gap: 6px; }
  .anchor-label { font-size: 12px; color: var(--text-secondary); }
  .anchor-grid { display: grid; grid-template-columns: repeat(3, 24px); grid-template-rows: repeat(3, 24px); gap: 2px; }
  .anchor-cell { display: flex; align-items: center; justify-content: center; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 3px; color: var(--text-muted); cursor: pointer; }
  .anchor-cell:hover { border-color: var(--border-light); }
  .anchor-cell.active { border-color: var(--accent); color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:disabled { opacity: 0.5; }
  .btn-primary:hover { background: var(--accent-strong); }
</style>
