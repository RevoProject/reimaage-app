<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { Eye, Lock } from '@lucide/svelte';
  import ContextMenu from './ContextMenu.svelte';
  import type { Layer } from '../../types/editor';

  let { layer, oncontextmenu }: { layer: Layer; oncontextmenu?: (e: MouseEvent, layerId: string) => void } = $props();

  let ctxMenu = $state<{ x: number; y: number } | null>(null);
  let thumbCanvas: HTMLCanvasElement | undefined = $state();
  let isDragging = $state(false);
  let dropPosition = $state<'before' | 'after' | null>(null);

  function onDragStart(e: DragEvent) {
    isDragging = true;
    e.dataTransfer!.effectAllowed = 'move';
    e.dataTransfer!.setData('text/plain', layer.id);
  }

  function onDragEnd() {
    isDragging = false;
    dropPosition = null;
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'move';
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    dropPosition = e.clientY < midY ? 'before' : 'after';
  }

  function onDragLeave() {
    dropPosition = null;
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    isDragging = false;
    const dragLayerId = e.dataTransfer!.getData('text/plain');
    if (dragLayerId && dragLayerId !== layer.id && dropPosition) {
      editor.reorderLayer(dragLayerId, layer.id, dropPosition === 'before' ? 'after' : 'before');
    }
    dropPosition = null;
  }

  function toggleVisibility(e: Event) {
    e.stopPropagation();
    editor.toggleLayerVisibility(layer.id);
  }

  function handleContextMenu(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    editor.selectLayer(layer.id);
    if (oncontextmenu) {
      oncontextmenu(e, layer.id);
    } else {
      ctxMenu = { x: e.clientX, y: e.clientY };
    }
  }

  function handleCtxAction(action: string) {
    ctxMenu = null;
    switch (action) {
      case 'rename': handleRename(); break;
      case 'duplicate': editor.duplicateLayer(layer.id); break;
      case 'delete': editor.deleteLayer(layer.id); break;
      case 'lock': editor.toggleLayerLock(layer.id); break;
      case 'visibility': editor.toggleLayerVisibility(layer.id); break;
      case 'move-up': editor.moveLayerUp(layer.id); break;
      case 'move-down': editor.moveLayerDown(layer.id); break;
      case 'blending-options': openBlendingOptions(); break;
      case 'round-corners': handleRoundCorners(); break;
    }
  }

  async function handleRename() {
    const name = await modals.showInput({ title: 'Rename Layer', value: layer.name, placeholder: 'Layer name' });
    if (name !== null && name.trim()) {
      editor.renameLayer(layer.id, name.trim());
    }
  }

  function openBlendingOptions() {
    modals.blendingOptionsLayerId = layer.id;
    modals.blendingOptionsOpen = true;
  }

  async function handleRoundCorners() {
    const val = await modals.showInput({ title: 'Round Corners', value: String(layer.cornerRadius ?? 0), placeholder: 'Radius in pixels', type: 'number', min: '0', max: '500' });
    if (val !== null) {
      const r = parseInt(val, 10);
      if (!isNaN(r) && r >= 0) {
        editor.setCornerRadius(layer.id, r);
      }
    }
  }

  $effect(() => {
    void [editor.contentVersion, editor.canvas.width, editor.canvas.height, layer.id];
    if (!thumbCanvas) return;
    const canvas = thumbCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = 28;
    canvas.height = 28;
    ctx.clearRect(0, 0, 28, 28);

    const checkSize = 4;
    for (let y = 0; y < 28; y += checkSize) {
      for (let x = 0; x < 28; x += checkSize) {
        ctx.fillStyle = ((x / checkSize + y / checkSize) % 2 === 0) ? '#555' : '#444';
        ctx.fillRect(x, y, checkSize, checkSize);
      }
    }

    const layerCanvas = editor.getLayerCanvas(layer.id);
    if (layerCanvas) {
      const scale = 28 / Math.max(editor.canvas.width, editor.canvas.height);
      ctx.translate((28 - editor.canvas.width * scale) / 2, (28 - editor.canvas.height * scale) / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(layerCanvas, layer.x, layer.y);
    }
  });

  const typeColors: Record<string, string> = {
    adjustment: '#7C5CEB',
    image: '#3B82F6',
    group: '#22C55E',
  };

  const layerMenuItems = [
    { label: 'Rename Layer', action: 'rename' },
    { label: 'Duplicate Layer', action: 'duplicate' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Blending Options...', action: 'blending-options' },
    { label: 'Round Corners...', action: 'round-corners' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Hide/Show', action: 'visibility' },
    { label: 'Lock/Unlock', action: 'lock' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Move Up', action: 'move-up' },
    { label: 'Move Down', action: 'move-down' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Delete Layer', action: 'delete', danger: true },
  ];
</script>

<div
  class={['layer-item', { active: editor.activeLayerId === layer.id, hidden: !layer.visible, dragging: isDragging, 'drop-above': dropPosition === 'before', 'drop-below': dropPosition === 'after' }]}
  onclick={() => editor.selectLayer(layer.id)}
  oncontextmenu={handleContextMenu}
  ondblclick={openBlendingOptions}
  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') editor.selectLayer(layer.id); }}
  draggable="true"
  ondragstart={onDragStart}
  ondragend={onDragEnd}
  ondragover={onDragOver}
  ondragleave={onDragLeave}
  ondrop={onDrop}
  role="button"
  tabindex="0"
>
  <button class="visibility-btn" onclick={toggleVisibility} ondblclick={(e) => e.stopPropagation()} title={layer.visible ? 'Hide' : 'Show'}>
    <span class={['eye-wrap', { dimmed: !layer.visible }]}>
      <Eye size={12} />
    </span>
  </button>

  <div class="layer-thumbnail" style="border-left: 2px solid {typeColors[layer.type] || '#3B82F6'}">
    <canvas bind:this={thumbCanvas} width="28" height="28"></canvas>
  </div>

  <span class="layer-name">{layer.name}</span>

  {#if layer.type === 'adjustment'}
    <div class="mask-thumb">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="4"/></svg>
    </div>
  {/if}

  {#if layer.cornerRadius > 0}
    <span class="corner-badge" title="Rounded corners: {layer.cornerRadius}px">R</span>
  {/if}

  {#if layer.mask}
    <button class={['mask-edit-btn', { editing: editor.editingMaskLayerId === layer.id }]}
      title={editor.editingMaskLayerId === layer.id ? 'Stop editing mask' : 'Edit mask'}
      onclick={(e) => { e.stopPropagation();
        if (editor.editingMaskLayerId === layer.id) editor.stopMaskEditing();
        else editor.startMaskEditing(layer.id);
      }}>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20"/><path d="M12 2a10 10 0 0 0 0 20"/></svg>
    </button>
  {/if}

  <button class="fx-btn" title="Blending Options" onclick={(e) => { e.stopPropagation(); openBlendingOptions(); }}>fx</button>

  {#if layer.locked}
    <button class="lock-icon-wrap" title="Unlock layer" aria-label="Unlock layer" ondblclick={(e) => e.stopPropagation()}
      onclick={(e) => { e.stopPropagation(); editor.toggleLayerLock(layer.id); }}><Lock size={10} /></button>
  {/if}
</div>

{#if ctxMenu}
  <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={layerMenuItems}
    onclose={() => ctxMenu = null} onaction={handleCtxAction} />
{/if}

<style>
  .layer-item { display: flex; align-items: center; gap: 6px; padding: 4px 8px; width: 100%; text-align: left; color: var(--text-secondary); transition: all 0.1s; border-left: 2px solid transparent; }
  .layer-item:hover { background: var(--bg-elevated); }
  .layer-item.active { background: var(--accent-dim); border-left-color: var(--accent); color: var(--text-primary); }
  .layer-item.hidden { opacity: 0.4; }
  .layer-item.dragging { opacity: 0.4; }
  .layer-item.drop-above { border-top: 2px solid var(--accent); }
  .layer-item.drop-below { border-bottom: 2px solid var(--accent); }
  .visibility-btn { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; color: var(--text-muted); flex-shrink: 0; border-radius: 2px; padding: 0; }
  .visibility-btn:hover { color: var(--text-primary); background: var(--bg-secondary); }
  .layer-thumbnail { width: 28px; height: 28px; background: var(--bg-secondary); border-radius: 3px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; overflow: hidden; }
  .layer-thumbnail canvas { display: block; width: 28px; height: 28px; border-radius: 3px; }
  .layer-name { font-size: 11px; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mask-thumb { color: var(--text-muted); display: flex; flex-shrink: 0; }
  .lock-icon-wrap { padding: 0; color: var(--text-muted); display: flex; flex-shrink: 0; }
  .eye-wrap { display: flex; color: var(--text-muted); }
  .eye-wrap.dimmed { opacity: 0.3; }
  .fx-btn { font-size: 9px; font-weight: 700; font-style: italic; color: var(--text-muted); padding: 1px 4px; border-radius: 3px; flex-shrink: 0; line-height: 1; }
  .fx-btn:hover { color: var(--accent); background: var(--bg-elevated); }
  .corner-badge { font-size: 8px; font-weight: 700; color: var(--text-muted); background: var(--bg-elevated); border-radius: 3px; padding: 1px 3px; flex-shrink: 0; line-height: 1; }
  .mask-edit-btn { width: 16px; height: 16px; display: flex; align-items: center; justify-content: center; border-radius: 3px; color: var(--text-muted); flex-shrink: 0; padding: 0; }
  .mask-edit-btn:hover { color: var(--text-primary); background: var(--bg-secondary); }
  .mask-edit-btn.editing { color: #b482ff; background: rgba(180, 130, 255, 0.2); }
</style>
