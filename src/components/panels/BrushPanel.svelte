<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { X } from '@lucide/svelte';

  interface BrushPreset {
    name: string;
    shape: 'circle' | 'square';
    hardness: number;
    opacity: number;
    flow: number;
  }

  const presets: BrushPreset[] = [
    { name: 'Soft Round', shape: 'circle', hardness: 0, opacity: 100, flow: 80 },
    { name: 'Hard Round', shape: 'circle', hardness: 100, opacity: 100, flow: 100 },
    { name: 'Soft Flat', shape: 'square', hardness: 0, opacity: 100, flow: 80 },
    { name: 'Hard Flat', shape: 'square', hardness: 100, opacity: 100, flow: 100 },
    { name: 'Soft Airbrush', shape: 'circle', hardness: 0, opacity: 40, flow: 30 },
    { name: 'Hard Airbrush', shape: 'circle', hardness: 80, opacity: 40, flow: 60 },
    { name: 'Spatter', shape: 'circle', hardness: 60, opacity: 70, flow: 50 },
    { name: 'Chalk', shape: 'circle', hardness: 30, opacity: 60, flow: 70 },
  ];

  function selectPreset(preset: BrushPreset) {
    editor.toolOptions = {
      ...editor.toolOptions,
      brush: {
        ...editor.toolOptions.brush,
        preset: preset.name,
        shape: preset.shape,
        hardness: preset.hardness,
        opacity: preset.opacity,
        flow: preset.flow,
      }
    };
  }

  function getBlur(hardness: number): number {
    return (100 - hardness) / 8;
  }

  function getShape(preset: BrushPreset): string {
    return preset.shape === 'square' ? '2px' : '50%';
  }
</script>

{#if ui.brushPanelOpen}
  <div class="panel">
    <div class="panel-header">
      <span>Brush</span>
      <button onclick={() => ui.toggleBrushPanel()}>
        <X size={14} />
      </button>
    </div>

    <div class="stroke-preview">
      <svg width="100%" height="40" viewBox="0 0 220 40" preserveAspectRatio="none">
        <defs>
          <filter id="stroke-blur" filterUnits="userSpaceOnUse" x="0" y="0" width="220" height="40">
            <feGaussianBlur stdDeviation={getBlur(editor.toolOptions.brush.hardness) * 0.5} />
          </filter>
        </defs>
        <line
          x1="10" y1="20" x2="210" y2="20"
          stroke={editor.fgColor}
          stroke-width={Math.min(editor.toolOptions.brush.size * 0.3, 36)}
          stroke-linecap="round"
          opacity={editor.toolOptions.brush.opacity / 100}
          filter="url(#stroke-blur)"
        />
      </svg>
    </div>

    <div class="presets-grid">
      {#each presets as preset}
        <button
          class={['preset-card', { active: editor.toolOptions.brush.preset === preset.name }]}
          onclick={() => selectPreset(preset)}
          title={preset.name}
        >
          <div class="preset-preview">
            <div
              class="preset-dot"
              style="
                width: 22px;
                height: 22px;
                border-radius: {getShape(preset)};
                background: var(--text-primary);
                opacity: {preset.opacity / 100};
                filter: blur({getBlur(preset.hardness)}px);
              "
            ></div>
          </div>
          <span class="preset-name">{preset.name.split(' ')[0]}</span>
        </button>
      {/each}
    </div>

    <div class="slider-group">
      <div class="slider-row">
        <label for="brush-size">Size</label>
        <input id="brush-size" type="range" min="1" max="500" value={editor.toolOptions.brush.size}
          oninput={(e) => editor.updateBrushSize(parseInt((e.target as HTMLInputElement).value))} />
        <span class="slider-value">{editor.toolOptions.brush.size} px</span>
      </div>
      <div class="slider-row">
        <label for="brush-opacity">Opacity</label>
        <input id="brush-opacity" type="range" min="0" max="100" value={editor.toolOptions.brush.opacity}
          oninput={(e) => editor.updateBrushOpacity(parseInt((e.target as HTMLInputElement).value))} />
        <span class="slider-value">{editor.toolOptions.brush.opacity}%</span>
      </div>
      <div class="slider-row">
        <label for="brush-flow">Flow</label>
        <input id="brush-flow" type="range" min="0" max="100" value={editor.toolOptions.brush.flow}
          oninput={(e) => editor.updateBrushFlow(parseInt((e.target as HTMLInputElement).value))} />
        <span class="slider-value">{editor.toolOptions.brush.flow}%</span>
      </div>
      <div class="slider-row">
        <label for="brush-hardness">Hardness</label>
        <input id="brush-hardness" type="range" min="0" max="100" value={editor.toolOptions.brush.hardness}
          oninput={(e) => editor.updateBrushHardness(parseInt((e.target as HTMLInputElement).value))} />
        <span class="slider-value">{editor.toolOptions.brush.hardness}%</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .panel {
    border-bottom: 1px solid var(--border);
  }
  .panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    font-size: 12px;
    font-weight: 600;
    color: var(--text-primary);
    border-bottom: 1px solid var(--border);
  }
  .panel-header button {
    color: var(--text-muted);
    padding: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-sm);
  }
  .panel-header button:hover {
    color: var(--text-primary);
    background: var(--bg-elevated);
  }
  .stroke-preview {
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-secondary);
  }
  .presets-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    padding: 8px;
    border-bottom: 1px solid var(--border);
  }
  .preset-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 6px 2px 4px;
    border-radius: var(--radius-sm);
    background: var(--bg-secondary);
    border: 1px solid transparent;
    transition: all 0.12s;
  }
  .preset-card:hover {
    background: var(--bg-elevated);
    border-color: var(--border-light);
  }
  .preset-card.active {
    background: var(--accent-dim);
    border-color: var(--accent);
  }
  .preset-preview {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-elevated);
    border-radius: var(--radius-sm);
  }
  .preset-dot {
    display: block;
  }
  .preset-name {
    font-size: 9px;
    color: var(--text-muted);
    text-align: center;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .preset-card.active .preset-name {
    color: var(--accent);
  }
  .slider-group {
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .slider-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .slider-row label {
    font-size: 11px;
    color: var(--text-secondary);
    min-width: 56px;
  }
  .slider-row input[type="range"] {
    flex: 1;
  }
  .slider-value {
    font-size: 11px;
    color: var(--text-muted);
    min-width: 40px;
    text-align: right;
  }
</style>
