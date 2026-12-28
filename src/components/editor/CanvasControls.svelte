<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { Hand, ZoomIn, ZoomOut, Maximize } from '@lucide/svelte';

  const allZoomPresets = [25, 50, 100, 200, 400, 800, 1600, 3200];

  let containerWidth = $state(0);

  let visiblePresets = $derived.by(() => {
    if (containerWidth >= 600) return allZoomPresets;
    if (containerWidth >= 400) return [25, 50, 100, 200, 400];
    if (containerWidth >= 320) return [50, 100, 200];
    return [100];
  });
</script>

<div class="canvas-controls" bind:clientWidth={containerWidth}>
  <button class={['ctrl-btn', { active: editor.activeTool === 'hand' }]} onclick={() => editor.setActiveTool('hand')} title="Hand tool (H)">
    <Hand size={14} />
  </button>
  <button class="ctrl-btn" onclick={() => editor.zoomOut()} title="Zoom out">
    <ZoomOut size={14} />
  </button>
  <input
    type="range"
    min="0"
    max={Math.log(3200)}
    step="0.01"
    aria-label="Zoom"
    value={Math.log(editor.canvas.zoom)}
    oninput={(e) => editor.zoomAt(Math.exp(parseFloat(e.currentTarget.value)), 0, 0)}
    class="zoom-slider"
    title="Zoom: {Math.round(editor.canvas.zoom)}%"
  />
  <button class="ctrl-btn" onclick={() => editor.zoomIn()} title="Zoom in">
    <ZoomIn size={14} />
  </button>
  <button class="ctrl-btn" onclick={() => editor.fitToScreen()} title="Fit to screen">
    <Maximize size={14} />
  </button>
  {#each visiblePresets as preset}
    <button
      class={['ctrl-btn text-btn', { active: Math.abs(editor.canvas.zoom - preset) < 1 }]}
      onclick={() => editor.setZoomPreset(preset)}
      title="Zoom {preset}%"
    >
      {preset}%
    </button>
  {/each}
</div>

<style>
  .canvas-controls { display: flex; align-items: center; gap: 4px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: 20px; padding: 4px 8px; box-shadow: var(--shadow-md); max-width: 100%; overflow: hidden; }
  .ctrl-btn { display: flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; border-radius: 12px; color: var(--text-secondary); transition: all 0.12s; flex-shrink: 0; padding: 0; }
  .ctrl-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .ctrl-btn:active { color: var(--accent); }
  .ctrl-btn.active { color: var(--accent); background: var(--accent-dim); }
  .ctrl-btn.text-btn { width: auto; padding: 0 6px; font-size: 10px; font-weight: 500; }
  .zoom-slider { width: 60px; min-width: 40px; flex: 0 1 80px; }
</style>
