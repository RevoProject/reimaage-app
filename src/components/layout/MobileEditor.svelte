<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { menuDefinitions } from '../../data/menuDefinitions';
  import { runAction } from '../../services/actions';
  import ToolOptions from '../editor/ToolOptions.svelte';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import CanvasWorkspace from '../editor/CanvasWorkspace.svelte';
  import MobileQuickActions from '../panels/MobileQuickActions.svelte';
  import Modals from '../modals/Modals.svelte';
  import {
    FolderOpen, Undo2, Redo2, Move, SquareDashedBottom, Lasso, WandSparkles, Crop, Pipette, Paintbrush, Eraser, Stamp, Type,
    Pentagon, Hand, ZoomIn, Eye, Plus, X, Download, Layers, Maximize2, ChevronRight, ChevronUp, ChevronDown,
    MousePointer2, Info, Sun, Bandage, Blend, PaintBucket, FolderPlus, Scissors, CopyPlus, Trash2, Edit3
  } from '@lucide/svelte';

  let menuOpen = $state(false);
  let expandedCategory = $state<string | null>(null);
  let layersOpen = $state(false);
  let mobileDragId = $state<string | null>(null);
  let mobileDropTarget = $state<{ id: string; pos: 'before' | 'after' } | null>(null);

  const categoryIcons: Record<string, any> = {
    File: FolderOpen, Edit: Undo2, Image: Maximize2, Layer: Layers,
    Select: MousePointer2, Adjust: Sun, Filter: Scissors, View: ZoomIn, Help: Info,
  };

  // Submenus are written out in full, there is no hover on a phone.
  const menuCategories = menuDefinitions.filter(cat => !cat.desktopOnly).map(cat => ({
    name: cat.name,
    icon: categoryIcons[cat.name] || FolderOpen,
    items: cat.items.filter(item => !item.desktopOnly)
      .flatMap(item => item.children?.map(child => ({ ...child, label: `${item.label}: ${child.label}` })) ?? [item]),
  }));

  const tools = [
    { id: 'move', icon: Move, label: 'Move' },
    { id: 'marquee', icon: SquareDashedBottom, label: 'Select' },
    { id: 'lasso', icon: Lasso, label: 'Lasso' },
    { id: 'magic-wand', icon: WandSparkles, label: 'Wand' },
    { id: 'crop', icon: Crop, label: 'Crop' },
    { id: 'eyedropper', icon: Pipette, label: 'Pick' },
    { id: 'brush', icon: Paintbrush, label: 'Brush' },
    { id: 'eraser', icon: Eraser, label: 'Eraser' },
    { id: 'clone', icon: Stamp, label: 'Clone' },
    { id: 'healing', icon: Bandage, label: 'Heal' },
    { id: 'gradient', icon: Blend, label: 'Gradient' },
    { id: 'bucket', icon: PaintBucket, label: 'Fill' },
    { id: 'text', icon: Type, label: 'Text' },
    { id: 'shape', icon: Pentagon, label: 'Shape' },
    { id: 'hand', icon: Hand, label: 'Hand' },
    { id: 'zoom', icon: ZoomIn, label: 'Zoom' },
  ];

  function closeMenu() { menuOpen = false; expandedCategory = null; }
  function closeLayers() { layersOpen = false; }

  function handleAction(action: string | undefined) {
    closeMenu();
    if (action) runAction(action);
  }

  function selectTool(id: string) {
    editor.setActiveTool(id as any);
  }

  const brushKey = $derived(editor.activeTool === 'eraser' ? 'eraser' : 'brush');
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="mobile-editor" onclick={closeMenu} onkeydown={(e) => { if (e.key === 'Escape') closeMenu(); }} role="presentation" tabindex="-1">
  <!-- APPLICATION TOPBAR -->
  <div class="app-topbar">
    <div class="app-bar-left">
      <span class="app-logo">R</span>
      <button class="app-menu-btn" onclick={(e) => { e.stopPropagation(); menuOpen = !menuOpen; }}>
        {#if menuOpen}<X size={18} />{:else}
          <span class="menu-icon-stack">
            <span></span><span></span><span></span>
          </span>
        {/if}
      </button>
    </div>
    <div class="app-bar-center">
      <span class="app-title">{editor.projectName}{editor.projectModified ? ' *' : ''}</span>
    </div>
    <div class="app-bar-right">
      <button class="app-action-btn" onclick={() => editor.undo()} disabled={!editor.canUndo}><Undo2 size={18} /></button>
      <button class="app-action-btn" onclick={() => editor.redo()} disabled={!editor.canRedo}><Redo2 size={18} /></button>
      <button class="app-action-btn" onclick={() => layersOpen = !layersOpen}><Layers size={18} /></button>
      <button class="app-action-btn" onclick={() => modals.exportOpen = true}><Download size={18} /></button>
    </div>
  </div>

  <!-- MENU DROPDOWN -->
  {#if menuOpen}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="menu-backdrop" onclick={closeMenu} onkeydown={(e) => { if (e.key === 'Escape') closeMenu(); }} role="presentation" tabindex="-1"></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="mobile-menu" onclick={(e) => e.stopPropagation()} onkeydown={(e) => { if (e.key === 'Escape') closeMenu(); }} role="presentation" tabindex="-1">
      {#each menuCategories as cat}
        <div class="menu-category">
          <button class={['cat-header', { expanded: expandedCategory === cat.name }]}
            onclick={() => { expandedCategory = expandedCategory === cat.name ? null : cat.name; }}>
            <span class="cat-icon"><cat.icon size={16} /></span>
            <span class="cat-label">{cat.name}</span>
            <span class={['cat-chevron', { rotated: expandedCategory === cat.name }]}><ChevronRight size={14} /></span>
          </button>
          {#if expandedCategory === cat.name}
            <div class="cat-items">
              {#each cat.items as item}
                {#if item.type === 'separator'}
                  <div class="menu-separator"></div>
                {:else}
                  <button class="menu-item"
                    onclick={() => handleAction(item.action)}>
                    <span class="mi-label">{item.label}</span>
                  </button>
                {/if}
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  <!-- BODY: Tool Rail + CanvasWorkspace (which includes document tabs) -->
  <div class="mobile-body">
    <div class="mobile-tool-rail">
      {#each tools as tool}
        <button
          class={['rail-tool', { active: editor.activeTool === tool.id }]}
          onclick={() => selectTool(tool.id)}
        >
          <tool.icon size={18} strokeWidth={1.5} />
        </button>
      {/each}
    </div>

    <div class="mobile-canvas-area">
      <CanvasWorkspace />
    </div>
  </div>

  <!-- BRUSH BAR -->
  {#if editor.activeTool === 'brush' || editor.activeTool === 'eraser' || editor.activeTool === 'clone' || editor.activeTool === 'healing'}
    <div class="mobile-brush-bar">
      <div class="brush-sliders">
        <div class="slider-row">
          <label for="m-size">Size</label>
          <input id="m-size" type="range" min="1" max="500" value={editor.toolOptions[brushKey].size}
            oninput={(e) => editor.updateToolOption(brushKey, 'size', parseInt((e.target as HTMLInputElement).value))} />
          <span>{editor.toolOptions[brushKey].size}px</span>
        </div>
        <div class="slider-row">
          <label for="m-opacity">Opacity</label>
          <input id="m-opacity" type="range" min="0" max="100" value={editor.toolOptions[brushKey].opacity}
            oninput={(e) => editor.updateToolOption(brushKey, 'opacity', parseInt((e.target as HTMLInputElement).value))} />
          <span>{editor.toolOptions[brushKey].opacity}%</span>
        </div>
        {#if editor.activeTool === 'brush'}
          <div class="slider-row"><ColorPicker value={editor.fgColor} label="Color" onchange={(v) => editor.fgColor = v} /></div>
        {/if}
      </div>
    </div>
  {:else if editor.activeTool === 'text'}
    <div class="mobile-brush-bar">
      <div class="brush-sliders">
        <div class="slider-row">
          <label for="m-text-size">Size</label>
          <input id="m-text-size" type="range" min="8" max="512" value={editor.toolOptions.text.fontSize}
            oninput={(e) => editor.setTextStyle('fontSize', parseInt(e.currentTarget.value))} />
          <span>{editor.toolOptions.text.fontSize}px</span>
        </div>
        <div class="slider-row"><ColorPicker value={editor.toolOptions.text.color} label="Color" onchange={(v) => editor.setTextStyle('color', v)} /></div>
      </div>
    </div>
  {:else if editor.activeTool === 'shape'}
    <div class="mobile-brush-bar">
      <div class="brush-sliders">
        <div class="slider-row">
          <select aria-label="Shape" value={editor.toolOptions.shape.shapeType} onchange={(e) => editor.updateToolOption('shape', 'shapeType', e.currentTarget.value)}>
            <option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option><option value="line">Line</option>
          </select>
          <ColorPicker value={editor.toolOptions.shape.fill} label="Color" onchange={(v) => editor.updateToolOption('shape', 'fill', v)} />
        </div>
      </div>
    </div>
  {/if}

  {#if ['marquee', 'lasso', 'magic-wand', 'bucket', 'gradient', 'crop'].includes(editor.activeTool)}
    <div class="mobile-brush-bar tool-options"><ToolOptions modes={false} /></div>
  {/if}

  <!-- SELECTION MODE BAR -->
  {#if editor.activeTool === 'marquee' || editor.activeTool === 'lasso' || editor.activeTool === 'magic-wand'}
    <div class="selection-ops-bar">
      <button class={['sel-op', { active: editor.selectionMode === 'replace' }]} onclick={() => editor.selectionMode = 'replace'}>Replace</button>
      <button class={['sel-op', { active: editor.selectionMode === 'add' }]} onclick={() => editor.selectionMode = 'add'}>Add</button>
      <button class={['sel-op', { active: editor.selectionMode === 'subtract' }]} onclick={() => editor.selectionMode = 'subtract'}>Subtract</button>
      <button class={['sel-op', { active: editor.selectionMode === 'intersect' }]} onclick={() => editor.selectionMode = 'intersect'}>Intersect</button>
    </div>
  {/if}

  <!-- LAYERS DRAWER -->
  {#if layersOpen}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="layers-drawer" onclick={(e) => e.stopPropagation()} onkeydown={(e) => { if (e.key === 'Escape') closeLayers(); }} role="presentation" tabindex="-1">
      <div class="drawer-header">
        <span class="drawer-title">Layers</span>
        <button class="drawer-close" onclick={closeLayers}><X size={16} /></button>
      </div>
      <div class="drawer-layers">
        {#each editor.layerRows as { layer, depth } (layer.id)}
          <div
            class={['drawer-layer', { active: editor.activeLayerId === layer.id, dragging: mobileDragId === layer.id, 'drop-above': mobileDropTarget?.id === layer.id && mobileDropTarget?.pos === 'before', 'drop-below': mobileDropTarget?.id === layer.id && mobileDropTarget?.pos === 'after' }]}
            onclick={() => { editor.selectLayer(layer.id); }}
            onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editor.selectLayer(layer.id); } }}
            ondblclick={async () => {
              const name = await modals.showInput({ title: 'Rename Layer', value: layer.name, placeholder: 'Layer name' });
              if (name !== null && name.trim()) editor.renameLayer(layer.id, name.trim());
            }}
            draggable="true"
            ondragstart={(e) => { mobileDragId = layer.id; e.dataTransfer!.effectAllowed = 'move'; e.dataTransfer!.setData('text/plain', layer.id); }}
            ondragend={() => { mobileDragId = null; mobileDropTarget = null; }}
            ondragover={(e) => {
              e.preventDefault();
              e.dataTransfer!.dropEffect = 'move';
              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const midY = rect.top + rect.height / 2;
              mobileDropTarget = { id: layer.id, pos: e.clientY < midY ? 'before' : 'after' };
            }}
            ondragleave={() => { if (mobileDropTarget?.id === layer.id) mobileDropTarget = null; }}
            ondrop={(e) => {
              e.preventDefault();
              const dragId = e.dataTransfer!.getData('text/plain');
              if (dragId && dragId !== layer.id && mobileDropTarget?.id === layer.id) {
                editor.reorderLayer(dragId, layer.id, mobileDropTarget.pos === 'before' ? 'after' : 'before');
              }
              mobileDragId = null;
              mobileDropTarget = null;
            }}
            role="button"
            tabindex="0"
          >
            {#if depth}<span style="width:{depth * 12}px"></span>{/if}
            <div class="drag-handle" onpointerdown={(e) => e.stopPropagation()}>⠿</div>
            <button class="layer-eye" onclick={(e) => { e.stopPropagation(); editor.toggleLayerVisibility(layer.id); }}>
              <span class={{ dimmed: !layer.visible }}><Eye size={14} /></span>
            </button>
            <span class="layer-name">{layer.name}</span>
            <span class="layer-opacity">{layer.opacity}%</span>
          </div>
        {/each}
      </div>
      <div class="drawer-actions-grid">
        <button class="drawer-action" onclick={() => { editor.addLayer(); }}>
          <Plus size={14} /> New
        </button>
        <button class="drawer-action" onclick={() => { editor.duplicateLayer(editor.activeLayerId); }}>
          <CopyPlus size={14} /> Duplicate
        </button>
        <button class="drawer-action danger" onclick={() => { editor.deleteLayer(editor.activeLayerId); }}>
          <Trash2 size={14} /> Delete
        </button>
      </div>
      <div class="drawer-actions-grid">
        <button class="drawer-action" onclick={() => runAction('group')}><FolderPlus size={14} /> Group</button>
        <button class="drawer-action" onclick={() => runAction('ungroup')}>Ungroup</button>
        <button class="drawer-action" onclick={() => { closeLayers(); runAction('edit-layer'); }}>Edit</button>
      </div>
      <div class="drawer-actions-grid">
        <button class="drawer-action" onclick={() => { editor.moveLayerUp(editor.activeLayerId); }}>
          <ChevronUp size={14} /> Up
        </button>
        <button class="drawer-action" onclick={() => { editor.moveLayerDown(editor.activeLayerId); }}>
          <ChevronDown size={14} /> Down
        </button>
        <button class="drawer-action" onclick={async () => {
          const layer = editor.layers.find(l => l.id === editor.activeLayerId);
          if (!layer) return;
          const name = await modals.showInput({ title: 'Rename Layer', value: layer.name, placeholder: 'Layer name' });
          if (name !== null && name.trim()) editor.renameLayer(editor.activeLayerId, name.trim());
        }}>
          <Edit3 size={14} /> Rename
        </button>
      </div>
    </div>
  {/if}
</div>

<MobileQuickActions />
<Modals />

<style>
  .mobile-editor { display: flex; flex-direction: column; height: 100%; width: 100%; background: var(--bg-app); position: relative; overflow: hidden; }

  .app-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 40px;
    padding: 0 8px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border);
    z-index: 50;
    flex-shrink: 0;
  }
  .app-bar-left {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .app-logo {
    width: 26px;
    height: 26px;
    background: var(--accent);
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 13px;
    color: white;
    flex-shrink: 0;
  }
  .app-menu-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--text-secondary);
    padding: 0;
  }
  .app-menu-btn:active { background: var(--bg-elevated); border-radius: var(--radius-sm); }
  .menu-icon-stack {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 16px;
  }
  .menu-icon-stack span {
    display: block;
    height: 2px;
    background: var(--text-secondary);
    border-radius: 1px;
  }
  .app-bar-center {
    flex: 1;
    min-width: 0;
    text-align: center;
  }
  .app-title {
    font-size: 12px;
    font-weight: 500;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: block;
    max-width: 160px;
    margin: 0 auto;
  }
  .app-bar-right {
    display: flex;
    align-items: center;
    gap: 0;
  }
  .app-action-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--text-secondary);
    padding: 0;
  }
  .app-action-btn:active { color: var(--text-primary); background: var(--bg-elevated); border-radius: var(--radius-sm); }
  .app-action-btn:disabled { opacity: 0.3; }

  .menu-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 199; }
  .mobile-menu { position: fixed; top: 40px; left: 0; right: 0; max-height: calc(100vh - 40px); overflow-y: auto; background: var(--bg-panel); border-bottom: 1px solid var(--border); z-index: 200; box-shadow: 0 4px 16px rgba(0,0,0,0.4); -webkit-overflow-scrolling: touch; }
  .menu-category { border-bottom: 1px solid var(--border); }
  .cat-header { display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px 16px; font-size: 14px; color: var(--text-secondary); text-align: left; font-weight: 500; }
  .cat-header:active, .cat-header.expanded { color: var(--text-primary); background: var(--bg-elevated); }
  .cat-icon { display: flex; width: 20px; color: var(--text-muted); flex-shrink: 0; }
  .cat-header.expanded .cat-icon { color: var(--accent); }
  .cat-label { flex: 1; }
  .cat-chevron { display: flex; transition: transform 0.15s; color: var(--text-muted); }
  .cat-chevron.rotated { transform: rotate(90deg); }
  .cat-items { padding: 0 0 4px 0; }
  .menu-item { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 11px 16px 11px 46px; font-size: 13px; color: var(--text-secondary); min-height: 44px; }
  .menu-item:active { background: var(--bg-elevated); color: var(--text-primary); }
  .menu-separator { height: 1px; background: var(--border); margin: 4px 16px; }
  .mi-label { flex: 1; }
  .mobile-body { flex: 1; display: flex; min-height: 0; position: relative; }
  .mobile-tool-rail { display: flex; flex-direction: column; gap: 2px; padding: 4px; background: var(--bg-panel); border-right: 1px solid var(--border); overflow-y: auto; flex-shrink: 0; width: var(--toolbar-width); -webkit-overflow-scrolling: touch; }
  .rail-tool { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); flex-shrink: 0; padding: 0; }
  .rail-tool:active, .rail-tool.active { color: var(--accent); background: var(--accent-dim); }
  .mobile-canvas-area { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; overflow: hidden; }
  .mobile-brush-bar.tool-options { display: flex; align-items: center; gap: 8px; overflow-x: auto; white-space: nowrap; }
  .mobile-brush-bar { background: var(--bg-panel); border-top: 1px solid var(--border); padding: 8px 16px; flex-shrink: 0; }
  .brush-sliders { display: flex; flex-direction: column; gap: 4px; }
  .slider-row { display: flex; align-items: center; gap: 8px; }
  .slider-row label { font-size: 11px; color: var(--text-secondary); min-width: 48px; }
  .slider-row input[type="range"] { flex: 1; min-height: 36px; }
  .slider-row span { font-size: 11px; color: var(--text-muted); min-width: 36px; text-align: right; }
  .layers-drawer { position: absolute; top: 40px; right: 0; bottom: 0; width: 260px; max-width: 80vw; background: var(--bg-panel); border-left: 1px solid var(--border); z-index: 90; display: flex; flex-direction: column; box-shadow: -2px 0 12px rgba(0,0,0,0.3); }
  .drawer-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-bottom: 1px solid var(--border); }
  .drawer-title { font-size: 14px; font-weight: 600; }
  .drawer-close { color: var(--text-muted); padding: 4px; display: flex; }
  .drawer-layers { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; }
  .drawer-layer { display: flex; align-items: center; gap: 8px; width: 100%; padding: 10px 14px; color: var(--text-secondary); font-size: 13px; text-align: left; border-bottom: 1px solid var(--border); }
  .drawer-layer:active, .drawer-layer.active { background: var(--accent-dim); color: var(--text-primary); }
  .drawer-layer.dragging { opacity: 0.4; }
  .drawer-layer.drop-above { border-top: 2px solid var(--accent); }
  .drawer-layer.drop-below { border-bottom: 2px solid var(--accent); }
  .layer-eye { color: var(--text-muted); padding: 4px; display: flex; }
  .layer-eye:active { color: var(--text-primary); }
  .layer-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .layer-opacity { font-size: 11px; color: var(--text-muted); }
  .drag-handle { color: var(--text-muted); cursor: grab; padding: 4px; font-size: 16px; flex-shrink: 0; user-select: none; touch-action: none; }
  .drawer-actions-grid { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 14px; }
  .drawer-action { display: flex; align-items: center; justify-content: center; gap: 4px; flex: 1; min-width: 0; padding: 8px 6px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-md); font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
  .drawer-action:active { background: var(--bg-hover); color: var(--text-primary); }
  .drawer-action.danger { color: var(--danger); }
  .drawer-action.danger:active { background: rgba(239,68,6,0.1); }
  :global(.dimmed) { opacity: 0.3; }
  .selection-ops-bar { display: flex; gap: 4px; padding: 6px 12px; background: var(--bg-panel); border-top: 1px solid var(--border); }
  .sel-op { flex: 1; padding: 8px; font-size: 11px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); text-align: center; }
  .sel-op.active { background: var(--accent-dim); border-color: var(--accent); color: var(--accent); }
</style>
