<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { openImageFile, openProjectFile } from '../../services/fileService';
  import { deserializeProject } from '../../services/projectSerializer';
  import { menuDefinitions, type MenuCategory } from '../../data/menuDefinitions';
  import CanvasWorkspace from '../editor/CanvasWorkspace.svelte';
  import MobileQuickActions from '../panels/MobileQuickActions.svelte';
  import NewProjectModal from '../modals/NewProjectModal.svelte';
  import ImageSizeModal from '../modals/ImageSizeModal.svelte';
  import ExportModal from '../modals/ExportModal.svelte';
  import InputModal from '../modals/InputModal.svelte';
  import AboutModal from '../modals/AboutModal.svelte';
  import RecoveryModal from '../modals/RecoveryModal.svelte';
  import {
    FolderOpen, Save, Undo2, Redo2, MoreHorizontal,
    Move, SquareDashedBottom, Lasso, WandSparkles, Crop,
    Pipette, Paintbrush, Eraser, Stamp, Type, Pentagon,
    Hand, ZoomIn, Eye, Plus, X, Download,
    RotateCcw, RotateCw, FlipHorizontal2, FlipVertical2,
    Layers, Maximize2, ChevronRight, ChevronUp, ChevronDown,
    MousePointer2, ZoomOut, Info, Sun, Scissors,
    CopyPlus, Trash2, Edit3
  } from 'lucide-svelte';

  let menuOpen = $state(false);
  let expandedCategory = $state<string | null>(null);
  let layersOpen = $state(false);
  let mobileDragId = $state<string | null>(null);
  let mobileDropTarget = $state<{ id: string; pos: 'before' | 'after' } | null>(null);

  const categoryIcons: Record<string, any> = {
    File: FolderOpen, Edit: Undo2, Image: Maximize2, Layer: Layers,
    Select: MousePointer2, Adjust: Sun, Filter: Scissors, View: ZoomIn, Help: Info,
  };

  type MobileMenuItem = { label: string; action: string; icon?: any; disabled?: boolean; type?: 'separator' };
  type MobileMenuCategory = { name: string; icon: any; items: MobileMenuItem[] };

  const menuCategories: MobileMenuCategory[] = menuDefinitions.map(cat => ({
    name: cat.name,
    icon: categoryIcons[cat.name] || FolderOpen,
    items: cat.items.map(item => ({
      ...item,
      icon: undefined,
    })),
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
    { id: 'text', icon: Type, label: 'Text' },
    { id: 'shape', icon: Pentagon, label: 'Shape' },
    { id: 'hand', icon: Hand, label: 'Hand' },
    { id: 'zoom', icon: ZoomIn, label: 'Zoom' },
  ];

  function closeMenu() { menuOpen = false; expandedCategory = null; }
  function closeLayers() { layersOpen = false; }

  function handleAction(action: string) {
    menuOpen = false;
    expandedCategory = null;
    switch (action) {
      case 'new-project': modals.newProjectOpen = true; break;
      case 'open-image': handleOpen(); break;
      case 'open-project': handleOpenProject(); break;
      case 'import-layer': handleImportLayer(); break;
      case 'save': handleSave(); break;
      case 'save-as': handleSave(); break;
      case 'export': modals.exportOpen = true; break;
      case 'quick-export-png': break;
      case 'export-psd': modals.psdExportOpen = true; break;
      case 'undo': editor.undo(); break;
      case 'redo': editor.redo(); break;
      case 'delete': editor.selection = { ...editor.selection, type: null, maskDataUrl: null, bounds: null, points: [], editing: false }; break;
      case 'select-all': editor.applyNewSelection('rectangle', { x: 0, y: 0, width: editor.canvas.width, height: editor.canvas.height }, null); break;
      case 'deselect': editor.selection = { type: null, maskDataUrl: null, bounds: null, points: [], editing: false }; break;
      case 'select-inverse': editor.selectInverse(); break;
      case 'image-size': modals.imageSizeOpen = true; break;
      case 'canvas-size': modals.canvasSizeOpen = true; break;
      case 'rotate-left': editor.rotateCanvas(-90); break;
      case 'rotate-right': editor.rotateCanvas(90); break;
      case 'flip-h': editor.flipCanvas(true); break;
      case 'flip-v': editor.flipCanvas(false); break;
      case 'add-layer': editor.addLayer(); break;
      case 'duplicate-layer': editor.duplicateLayer(editor.activeLayerId); break;
      case 'delete-layer': editor.deleteLayer(editor.activeLayerId); break;
      case 'adjust-bc': modals.brightnessOpen = true; break;
      case 'adjust-hs': modals.hueSatOpen = true; break;
      case 'adjust-bw': modals.bwOpen = true; break;
      case 'adjust-invert': break;
      case 'filter-blur': modals.gaussianBlurOpen = true; break;
      case 'zoom-in': editor.zoomIn(); break;
      case 'zoom-out': editor.zoomOut(); break;
      case 'fit-screen': editor.fitToScreen(); break;
      case 'copy': editor.copySelection(); break;
      case 'cut': editor.cutSelection(); break;
      case 'paste': editor.pasteClipboard(); break;
      case 'shortcuts': modals.shortcutsOpen = true; break;
      case 'about': modals.aboutOpen = true; break;
    }
  }

  async function handleOpen() {
    const img = await openImageFile();
    if (img) {
      editor.setProject(img.name, img.width, img.height, '#ffffff');
      const image = new Image();
      image.src = img.canvas.toDataURL();
      editor.canvasImage = image;
    }
  }

  async function handleOpenProject() {
    const json = await openProjectFile();
    if (json) {
      try {
        const data = deserializeProject(json);
        editor.loadProject(data);
      } catch (e) { console.error(e); }
    }
  }

  function handleSave() {
    const data = editor.getProjectData();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${editor.projectName}.reevimg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    editor.projectModified = false;
  }

  async function handleImportLayer() {
    const { importImageFile } = await import('../../services/fileService');
    const img = await importImageFile();
    if (img) {
      const image = new Image();
      image.src = img.canvas.toDataURL();
      image.onload = () => {
        editor.canvasImage = image;
        editor.setProject(img.name, img.width, img.height, '#ffffff', image);
      };
    }
  }

  function selectTool(id: string) {
    editor.setActiveTool(id as any);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="mobile-editor" onclick={closeMenu}>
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
    <div class="menu-backdrop" onclick={closeMenu}></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="mobile-menu" onclick={(e) => e.stopPropagation()}>
      {#each menuCategories as cat}
        <div class="menu-category">
          <button class="cat-header" class:expanded={expandedCategory === cat.name}
            onclick={() => { expandedCategory = expandedCategory === cat.name ? null : cat.name; }}>
            <span class="cat-icon"><cat.icon size={16} /></span>
            <span class="cat-label">{cat.name}</span>
            <span class="cat-chevron" class:rotated={expandedCategory === cat.name}><ChevronRight size={14} /></span>
          </button>
          {#if expandedCategory === cat.name}
            <div class="cat-items">
              {#each cat.items as item}
                {#if item.type === 'separator'}
                  <div class="menu-separator"></div>
                {:else}
                  <button class="menu-item" class:disabled={item.disabled}
                    onclick={() => !item.disabled && handleAction(item.action)}>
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
          class="rail-tool"
          class:active={editor.activeTool === tool.id}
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
  {#if editor.activeTool === 'brush' || editor.activeTool === 'eraser'}
    <div class="mobile-brush-bar">
      <div class="brush-sliders">
        <div class="slider-row">
          <label for="m-size">Size</label>
          <input id="m-size" type="range" min="1" max="500" value={editor.toolOptions[editor.activeTool]?.size ?? 32}
            oninput={(e) => editor.updateBrushSize(parseInt((e.target as HTMLInputElement).value))} />
          <span>{editor.toolOptions[editor.activeTool]?.size ?? 32}px</span>
        </div>
        <div class="slider-row">
          <label for="m-opacity">Opacity</label>
          <input id="m-opacity" type="range" min="0" max="100" value={editor.toolOptions[editor.activeTool]?.opacity ?? 100}
            oninput={(e) => editor.updateBrushOpacity(parseInt((e.target as HTMLInputElement).value))} />
          <span>{editor.toolOptions[editor.activeTool]?.opacity ?? 100}%</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- SELECTION MODE BAR -->
  {#if editor.activeTool === 'marquee' || editor.activeTool === 'lasso' || editor.activeTool === 'magic-wand'}
    <div class="selection-ops-bar">
      <button class="sel-op" class:active={editor.selectionMode === 'replace'} onclick={() => editor.selectionMode = 'replace'}>Replace</button>
      <button class="sel-op" class:active={editor.selectionMode === 'add'} onclick={() => editor.selectionMode = 'add'}>Add</button>
      <button class="sel-op" class:active={editor.selectionMode === 'subtract'} onclick={() => editor.selectionMode = 'subtract'}>Subtract</button>
      <button class="sel-op" class:active={editor.selectionMode === 'intersect'} onclick={() => editor.selectionMode = 'intersect'}>Intersect</button>
    </div>
  {/if}

  <!-- LAYERS DRAWER -->
  {#if layersOpen}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="layers-drawer" onclick={(e) => e.stopPropagation()}>
      <div class="drawer-header">
        <span class="drawer-title">Layers</span>
        <button class="drawer-close" onclick={closeLayers}><X size={16} /></button>
      </div>
      <div class="drawer-layers">
        {#each [...editor.layers].reverse() as layer (layer.id)}
          <div
            class="drawer-layer"
            class:active={editor.activeLayerId === layer.id}
            class:dragging={mobileDragId === layer.id}
            class:drop-above={mobileDropTarget?.id === layer.id && mobileDropTarget?.pos === 'before'}
            class:drop-below={mobileDropTarget?.id === layer.id && mobileDropTarget?.pos === 'after'}
            onclick={() => { editor.selectLayer(layer.id); }}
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
          >
            <div class="drag-handle" onpointerdown={(e) => e.stopPropagation()}>⠿</div>
            <button class="layer-eye" onclick={(e) => { e.stopPropagation(); editor.toggleLayerVisibility(layer.id); }}>
              <span class:dimmed={!layer.visible}><Eye size={14} /></span>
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
<NewProjectModal />
<ImageSizeModal />
<ExportModal />
<InputModal />
<AboutModal />
<RecoveryModal recoveryData={modals.recoveryData} />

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
  .menu-item.disabled { color: var(--text-muted); opacity: 0.5; pointer-events: none; }
  .menu-separator { height: 1px; background: var(--border); margin: 4px 16px; }
  .mi-label { flex: 1; }
  .mobile-body { flex: 1; display: flex; min-height: 0; position: relative; }
  .mobile-tool-rail { display: flex; flex-direction: column; gap: 2px; padding: 4px; background: var(--bg-panel); border-right: 1px solid var(--border); overflow-y: auto; flex-shrink: 0; width: var(--toolbar-width); -webkit-overflow-scrolling: touch; }
  .rail-tool { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); flex-shrink: 0; padding: 0; }
  .rail-tool:active, .rail-tool.active { color: var(--accent); background: var(--accent-dim); }
  .mobile-canvas-area { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; overflow: hidden; }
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
