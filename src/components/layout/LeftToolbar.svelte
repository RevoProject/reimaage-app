<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { tools } from '../../data/tools';
  import type { ToolId } from '../../types/editor';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import {
    Move, SquareDashedBottom, Lasso, WandSparkles, Crop,
    Pipette, Paintbrush, Eraser, Stamp, Type, Pentagon,
    Hand, ZoomIn, Bandage, Blend, PaintBucket, ChevronDown, Circle, RectangleHorizontal, Minus
  } from '@lucide/svelte';

  const iconMap: Record<string, any> = {
    Move, SquareDashedBottom, Lasso, WandSparkles, Crop,
    Pipette, Paintbrush, Eraser, Stamp, Type, Pentagon,
    Hand, ZoomIn, Bandage, Blend, PaintBucket,
  };

  const marqueeIcon = $derived(
    editor.toolOptions.marquee.style === 'ellipse' ? Circle : RectangleHorizontal
  );

  const shapeIcon = $derived(
    editor.toolOptions.shape.shapeType === 'ellipse' ? Circle :
    editor.toolOptions.shape.shapeType === 'line' ? Minus : Pentagon
  );

  function focusSearch() {
    document.querySelector<HTMLInputElement>('.command-search input')?.focus();
  }

  function selectTool(id: ToolId) {
    editor.setActiveTool(id);
  }
</script>

<aside class="toolbar">
  <div class="tools-list">
    {#each tools as tool}
      {const Icon = $derived(iconMap[tool.icon])}
      <button
        class={['tool-btn', { active: editor.activeTool === tool.id }]}
        onclick={() => selectTool(tool.id)}
        title="{tool.label}{tool.shortcut ? ` (${tool.shortcut})` : ''}"
      >
        {#if tool.id === 'marquee'}
          {const MarqueeIcon = $derived(marqueeIcon)}
          <MarqueeIcon size={18} strokeWidth={1.5} />
        {:else if tool.id === 'shape'}
          {const ShapeIcon = $derived(shapeIcon)}
          <ShapeIcon size={18} strokeWidth={1.5} />
        {:else if Icon}
          <Icon size={18} strokeWidth={1.5} />
        {/if}
      </button>
    {/each}
  </div>

  <div class="toolbar-bottom">
    <div class="color-controls">
      <div class="color-stack">
        <ColorPicker value={editor.fgColor} onchange={(v) => editor.fgColor = v} />
        <div class="bg-swatch-wrap">
          <ColorPicker value={editor.bgColor} onchange={(v) => editor.bgColor = v} />
        </div>
      </div>
    </div>
    <button class="tool-btn" title="Find any function (Ctrl+K)" onclick={focusSearch}>
      <ChevronDown size={16} strokeWidth={1.5} />
    </button>
  </div>
</aside>

<style>
  .toolbar { width: var(--toolbar-width); background: var(--bg-panel); border-right: 1px solid var(--border); display: flex; flex-direction: column; align-items: center; padding: 6px 0; flex-shrink: 0; overflow-y: auto; overflow-x: hidden; }
  .tools-list { display: flex; flex-direction: column; gap: 1px; width: 100%; padding: 0 4px; }
  .tool-btn { display: flex; align-items: center; justify-content: center; width: 36px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); transition: all 0.12s; position: relative; flex-shrink: 0; }
  .tool-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .tool-btn.active { color: var(--accent); background: var(--accent-dim); }
  .toolbar-bottom { margin-top: auto; display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 8px; border-top: 1px solid var(--border); width: 100%; }
  .color-controls { padding: 4px; }
  .color-stack { display: flex; flex-direction: column; gap: 2px; }
  .bg-swatch-wrap { margin-left: 12px; }
</style>
