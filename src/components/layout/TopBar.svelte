<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { openImageFile, openProjectFile } from '../../services/fileService';
  import { deserializeProject } from '../../services/projectSerializer';
  import { quickExportPng } from '../../services/exportService';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import {
    Share, Bell, User, Undo2, Redo2, FolderOpen, Save, Download,
    FilePlus, FolderInput, CopyPlus, ImageDown, X, FileImage,
    Scissors, ClipboardPaste, Trash2, RectangleHorizontal, MousePointer2,
    Maximize, RotateCcw, RotateCw, FlipHorizontal2, FlipVertical2,
    Layers, Plus, Copy, Trash,
    ZoomIn, ZoomOut, Maximize2, PanelLeftClose, PanelRightClose, PanelBottomClose,
    Keyboard, Info, Monitor,
    Link, Unlink, Italic, Underline,
    AlignVerticalSpaceAround,
    AlignStartVertical, AlignCenterVertical, AlignEndVertical,
    AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
    Sun, Contrast, SlidersHorizontal, Eye, Droplets, Palette, Blend,
    CircleDot, Filter,
    Search, Wand2, Cloud,
    Grid,
    ChevronRight, Square, SquareDashedBottom, EyeOff, Columns2, LayoutDashboard
  } from 'lucide-svelte';

  let openMenu = $state<string | null>(null);
  let fontFileInput: HTMLInputElement | undefined = $state();

  const menuItems = ['File', 'Edit', 'Image', 'Layer', 'Select', 'Adjust', 'Filter', 'View', 'Window', 'Help'];

  const systemFonts = [
    'Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Georgia', 'Courier New',
    'Verdana', 'Trebuchet MS', 'Impact', 'Comic Sans MS', 'Palatino',
    'Garamond', 'Bookman', 'Tahoma', 'Lucida Console', 'Monaco',
    'Consolas', 'Cambria', 'Calibri', 'Candara', 'Corbel',
  ];

  const fontWeights = [
    { label: 'Thin', value: '100' }, { label: 'Light', value: '300' },
    { label: 'Regular', value: '400' }, { label: 'Medium', value: '500' },
    { label: 'Semi Bold', value: '600' }, { label: 'Bold', value: '700' },
    { label: 'Extra Bold', value: '800' }, { label: 'Black', value: '900' },
  ];

  const allFonts = $derived([...systemFonts, ...editor.loadedFonts]);

  function handleFontUpload(e: Event) {
    const input = e.target as HTMLInputElement;
    if (!input.files) return;
    for (const file of Array.from(input.files)) {
      const reader = new FileReader();
      reader.onload = () => {
        const fontName = file.name.replace(/\.[^.]+$/, '');
        const fontFace = new FontFace(fontName, reader.result as ArrayBuffer);
        fontFace.load().then((loaded) => {
          document.fonts.add(loaded);
          editor.addLoadedFont(fontName);
          editor.updateToolOption('text', 'fontFamily', fontName);
        }).catch(() => {});
      };
      reader.readAsArrayBuffer(file);
    }
    input.value = '';
  }

  function loadSystemFonts() {
    if ('queryLocalFonts' in window) {
      (window as any).queryLocalFonts().then((fonts: any[]) => {
        const seen = new Set(editor.loadedFonts);
        for (const font of fonts) {
          if (!seen.has(font.family)) { seen.add(font.family); editor.addLoadedFont(font.family); }
        }
      }).catch(() => {});
    }
  }

  function toggleMenu(name: string) { openMenu = openMenu === name ? null : name; }
  function closeMenu() { openMenu = null; }

  function handleAction(action: string) {
    closeMenu();
    switch (action) {
      case 'new-project': modals.newProjectOpen = true; break;
      case 'open-image': handleOpenImage(); break;
      case 'open-project': handleOpenProject(); break;
      case 'import-layer': handleImportLayer(); break;
      case 'import-svg': handleImportSvg(); break;
      case 'save': handleSave(); break;
      case 'save-as': handleSave(); break;
      case 'export': modals.exportOpen = true; break;
      case 'quick-export-png': handleQuickExport(); break;
      case 'export-psd': modals.psdExportOpen = true; break;
      case 'undo': editor.undo(); break;
      case 'redo': editor.redo(); break;
      case 'image-size': modals.imageSizeOpen = true; break;
      case 'canvas-size': modals.canvasSizeOpen = true; break;
      case 'rotate-left': editor.rotateCanvas(-90); break;
      case 'rotate-right': editor.rotateCanvas(90); break;
      case 'flip-h': editor.flipCanvas(true); break;
      case 'flip-v': editor.flipCanvas(false); break;
      case 'crop': editor.setActiveTool('crop'); break;
      case 'add-layer': editor.addLayer(); break;
      case 'duplicate-layer': editor.duplicateLayer(editor.activeLayerId); break;
      case 'delete-layer': editor.deleteLayer(editor.activeLayerId); break;
      case 'copy': editor.copySelection(); break;
      case 'cut': editor.cutSelection(); break;
      case 'paste': editor.pasteClipboard(); break;
      case 'shortcuts': modals.shortcutsOpen = true; break;
      case 'about': modals.aboutOpen = true; break;
      case 'zoom-in': editor.zoomIn(); break;
      case 'zoom-out': editor.zoomOut(); break;
      case 'fit-screen': editor.fitToScreen(); break;
      case 'zoom-100': editor.setZoomPreset(100); break;
      case 'toggle-left': ui.quickActionsOpen = !ui.quickActionsOpen; break;
      case 'toggle-right': ui.rightSidebarOpen = !ui.rightSidebarOpen; break;
      case 'toggle-bottom': ui.bottomBarOpen = !ui.bottomBarOpen; break;
      case 'select-all': editor.applyNewSelection('rectangle', { x: 0, y: 0, width: editor.canvas.width, height: editor.canvas.height }, null); break;
      case 'deselect': editor.selection = { type: null, maskDataUrl: null, bounds: null, points: [], editing: false }; break;
      case 'select-inverse': editor.selectInverse(); break;
      case 'select-feather': editor.selectFeather(5); break;
      case 'select-expand': editor.selectExpand(10); break;
      case 'select-contract': editor.selectContract(10); break;
      case 'mask-from-selection': editor.addLayerMaskFromSelection(); break;
      case 'mask-reveal-all': editor.addLayerMaskRevealAll(); break;
      case 'mask-hide-all': editor.addLayerMaskHideAll(); break;
      case 'mask-delete': editor.deleteLayerMask(); break;
      case 'mask-toggle': editor.toggleLayerMask(); break;
      case 'inverse': break;
      case 'color-range': break;
      case 'select-subject': break;
      case 'select-sky': break;
      case 'brightness': modals.brightnessOpen = true; break;
      case 'adjust-bc': modals.brightnessOpen = true; break;
      case 'adjust-hs': modals.hueSatOpen = true; break;
      case 'adjust-levels': modals.levelsOpen = true; break;
      case 'adjust-curves': modals.curvesOpen = true; break;
      case 'adjust-bw': modals.bwOpen = true; break;
      case 'adjust-invert': editor.adjustLayer(editor.activeLayerId, 'invert', true); break;
      case 'levels': modals.levelsOpen = true; break;
      case 'curves': modals.curvesOpen = true; break;
      case 'exposure': modals.exposureOpen = true; break;
      case 'vibrance': modals.vibranceOpen = true; break;
      case 'hue-sat': modals.hueSatOpen = true; break;
      case 'color-balance': modals.colorBalanceOpen = true; break;
      case 'bw': modals.bwOpen = true; break;
      case 'photo-filter': modals.photoFilterOpen = true; break;
      case 'gaussian-blur': modals.gaussianBlurOpen = true; break;
      case 'unsharp-mask': modals.unsharpMaskOpen = true; break;
      case 'reduce-noise': modals.reduceNoiseOpen = true; break;
      case 'toggle-quick-actions': ui.quickActionsOpen = !ui.quickActionsOpen; break;
      case 'toggle-brush-panel': ui.brushPanelOpen = !ui.brushPanelOpen; break;
      case 'toggle-right-sidebar': ui.rightSidebarOpen = !ui.rightSidebarOpen; break;
      case 'toggle-histogram': ui.histogramOpen = !ui.histogramOpen; break;
      case 'toggle-adjustments': ui.adjustmentsOpen = !ui.adjustmentsOpen; break;
      case 'toggle-layers': ui.layersOpen = !ui.layersOpen; break;
      case 'toggle-bottom-bar': ui.bottomBarOpen = !ui.bottomBarOpen; break;
      case 'toggle-pixel-grid': ui.pixelGridOn = !ui.pixelGridOn; break;
    }
  }

  async function handleOpenImage() {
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
      } catch (e) { console.error('Failed to open project', e); }
    }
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

  async function handleImportSvg() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.svg';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const { importSvgAsRaster } = await import('../../services/svgImporter');
      const result = await importSvgAsRaster(file);
      if (result) {
        const image = new Image();
        image.src = result.canvas.toDataURL();
        image.onload = () => {
          editor.canvasImage = image;
          editor.setProject(result.name, result.width, result.height, '#ffffff', image);
        };
      }
    };
    input.click();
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

  function handleQuickExport() {
    if (editor.mainCanvas) quickExportPng(editor.mainCanvas, editor.projectName);
  }

  function alignLayer(alignment: string) {
    editor.pushHistory();
  }

  const fileMenu = [
    { label: 'New Project', action: 'new-project', icon: FilePlus, shortcut: 'Ctrl+N' },
    { label: 'Open Image...', action: 'open-image', icon: FolderInput, shortcut: 'Ctrl+O' },
    { label: 'Open Project...', action: 'open-project', icon: FolderOpen },
    { label: 'Import Image as Layer...', action: 'import-layer', icon: FolderInput },
    { label: 'Import SVG as Layer...', action: 'import-svg', icon: FolderInput },
    { label: 'Import PSD (Experimental)...', action: 'import-psd', icon: FolderInput, disabled: true },
    { type: 'separator' as const },
    { label: 'Save Project', action: 'save', icon: Save, shortcut: 'Ctrl+S' },
    { label: 'Save Project As...', action: 'save-as', icon: CopyPlus, shortcut: 'Ctrl+Shift+S' },
    { type: 'separator' as const },
    { label: 'Export...', action: 'export', icon: Download, shortcut: 'Ctrl+E' },
    { label: 'Quick Export PNG', action: 'quick-export-png', icon: ImageDown },
    { label: 'Export as PSD Project', action: 'export-psd', icon: FileImage },
    { type: 'separator' as const },
    { label: 'Close Project', action: 'close', icon: X },
  ];

  const editMenu = [
    { label: 'Undo', action: 'undo', icon: Undo2, shortcut: 'Ctrl+Z' },
    { label: 'Redo', action: 'redo', icon: Redo2, shortcut: 'Ctrl+Shift+Z' },
    { type: 'separator' as const },
    { label: 'Cut', action: 'cut', icon: Scissors },
    { label: 'Copy', action: 'copy', icon: Copy },
    { label: 'Paste', action: 'paste', icon: ClipboardPaste },
    { label: 'Delete', action: 'delete', icon: Trash2 },
    { type: 'separator' as const },
    { label: 'Select All', action: 'select-all', icon: RectangleHorizontal },
    { label: 'Deselect', action: 'deselect', icon: MousePointer2 },
  ];

  const imageMenu = [
    { label: 'Image Size...', action: 'image-size', icon: Maximize },
    { label: 'Canvas Size...', action: 'canvas-size', icon: Maximize2 },
    { type: 'separator' as const },
    { label: 'Rotate Left 90°', action: 'rotate-left', icon: RotateCcw },
    { label: 'Rotate Right 90°', action: 'rotate-right', icon: RotateCw },
    { type: 'separator' as const },
    { label: 'Flip Horizontal', action: 'flip-h', icon: FlipHorizontal2 },
    { label: 'Flip Vertical', action: 'flip-v', icon: FlipVertical2 },
  ];

  const layerMenu = [
    { label: 'Add Layer', action: 'add-layer', icon: Plus },
    { label: 'Duplicate Layer', action: 'duplicate-layer', icon: Copy },
    { label: 'Delete Layer', action: 'delete-layer', icon: Trash },
    { type: 'separator' as const },
    { label: 'Mask', icon: ChevronRight, children: [
      { label: 'Add Mask (Reveal All)', action: 'mask-reveal-all' },
      { label: 'Add Mask (Hide All)', action: 'mask-hide-all' },
      { label: 'Delete Mask', action: 'mask-delete' },
      { label: 'Enable/Disable Mask', action: 'mask-toggle' },
    ]},
    { type: 'separator' as const },
    { label: 'Merge Down', action: 'merge-down', icon: Layers, disabled: true },
    { label: 'Flatten Image', action: 'flatten', icon: Layers, disabled: true },
  ];

  const viewMenu = [
    { label: 'Zoom In', action: 'zoom-in', icon: ZoomIn, shortcut: 'Ctrl+=' },
    { label: 'Zoom Out', action: 'zoom-out', icon: ZoomOut, shortcut: 'Ctrl+-' },
    { label: 'Fit Canvas', action: 'fit-screen', icon: Maximize2, shortcut: 'Ctrl+0' },
    { label: '100%', action: 'zoom-100', icon: Monitor, shortcut: 'Ctrl+1' },
    { type: 'separator' as const },
    { label: 'Toggle Left Panel', action: 'toggle-left', icon: PanelLeftClose },
    { label: 'Toggle Right Panel', action: 'toggle-right', icon: PanelRightClose },
    { label: 'Toggle Bottom Panel', action: 'toggle-bottom', icon: PanelBottomClose },
    { type: 'separator' as const },
    { label: 'Pixel Grid', action: 'toggle-pixel-grid', icon: Grid },
  ];

  const helpMenu = [
    { label: 'Keyboard Shortcuts', action: 'shortcuts', icon: Keyboard },
    { label: 'About ReImaage', action: 'about', icon: Info },
  ];

  const selectMenu = [
    { label: 'All', action: 'select-all', icon: RectangleHorizontal, shortcut: 'Ctrl+A' },
    { label: 'Deselect', action: 'deselect', icon: MousePointer2, shortcut: 'Ctrl+D' },
    { label: 'Inverse', action: 'select-inverse', icon: SquareDashedBottom },
    { type: 'separator' as const },
    { label: 'Feather...', action: 'select-feather', icon: MousePointer2 },
    { label: 'Expand...', action: 'select-expand', icon: MousePointer2 },
    { label: 'Contract...', action: 'select-contract', icon: MousePointer2 },
    { type: 'separator' as const },
    { label: 'Add Mask from Selection', action: 'mask-from-selection', icon: Layers },
  ];

  const adjustMenu = [
    { label: 'Brightness/Contrast...', action: 'brightness', icon: Sun },
    { label: 'Levels...', action: 'levels', icon: SlidersHorizontal },
    { label: 'Curves...', action: 'curves', icon: Eye },
    { label: 'Exposure...', action: 'exposure', icon: CircleDot },
    { type: 'separator' as const },
    { label: 'Vibrance...', action: 'vibrance', icon: Droplets },
    { label: 'Hue/Saturation...', action: 'hue-sat', icon: Palette },
    { label: 'Color Balance...', action: 'color-balance', icon: Blend },
    { type: 'separator' as const },
    { label: 'Black & White...', action: 'bw', icon: EyeOff },
    { label: 'Photo Filter...', action: 'photo-filter', icon: Filter },
  ];

  const filterMenu = [
    { label: 'Blur', icon: ChevronRight, children: [
      { label: 'Gaussian Blur...', action: 'gaussian-blur' },
    ]},
    { label: 'Sharpen', icon: ChevronRight, children: [
      { label: 'Unsharp Mask...', action: 'unsharp-mask' },
    ]},
    { label: 'Noise', icon: ChevronRight, children: [
      { label: 'Reduce Noise...', action: 'reduce-noise' },
    ]},
    { type: 'separator' as const },
    { label: 'Distort', action: 'distort', disabled: true },
    { label: 'Stylize', action: 'stylize', disabled: true },
  ];

  const windowMenu = [
    { label: 'Quick Actions', action: 'toggle-quick-actions', icon: SquareDashedBottom },
    { label: 'Brush Panel', action: 'toggle-brush-panel', icon: CircleDot },
    { type: 'separator' as const },
    { label: 'Right Sidebar', action: 'toggle-right-sidebar', icon: Columns2 },
    { label: 'Histogram', action: 'toggle-histogram', icon: LayoutDashboard },
    { label: 'Adjustments', action: 'toggle-adjustments', icon: SlidersHorizontal },
    { label: 'Layers', action: 'toggle-layers', icon: Layers },
    { type: 'separator' as const },
    { label: 'Bottom Bar', action: 'toggle-bottom-bar', icon: PanelBottomClose },
  ];

  const menus: Record<string, any[]> = {
    File: fileMenu, Edit: editMenu, Image: imageMenu, Layer: layerMenu,
    Select: selectMenu, Adjust: adjustMenu, Filter: filterMenu, View: viewMenu, Window: windowMenu, Help: helpMenu,
  };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="topbar" onclick={closeMenu} onkeydown={(e) => { if (e.key === "Escape") closeMenu(); }}>
  <div class="topbar-main">
    <div class="logo-area">
      <span class="logo-icon">R</span>
      <span class="logo-text">ReImaage</span>
    </div>
    <nav class="menu-items">
      {#each menuItems as item}
        <div class="menu-wrapper">
          <button class="menu-item" class:active={openMenu === item}
            onclick={(e) => { e.stopPropagation(); toggleMenu(item); }}>
            {item}
          </button>
          {#if openMenu === item && menus[item]?.length > 0}
            <div class="dropdown" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
              {#each menus[item] as mi}
                {#if mi.type === 'separator'}
                  <div class="sep"></div>
                {:else if mi.children}
                  <div class="dropdown-submenu">
                    <button class="dropdown-item" class:disabled={mi.disabled}>
                      <span class="mi-icon">{#if mi.icon}<mi.icon size={14} />{/if}</span>
                      <span class="mi-label">{mi.label}</span>
                      <span class="mi-arrow"><ChevronRight size={12} /></span>
                    </button>
                    <div class="submenu">
                      {#each mi.children as child}
                        <button class="dropdown-item" class:disabled={child.disabled}
                          onclick={() => !child.disabled && handleAction(child.action)}>
                          <span class="mi-label">{child.label}</span>
                          {#if child.shortcut}
                            <span class="shortcut">{child.shortcut}</span>
                          {/if}
                        </button>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <button class="dropdown-item" class:disabled={mi.disabled}
                    onclick={() => !mi.disabled && handleAction(mi.action)}>
                    <span class="mi-icon">{#if mi.icon}<mi.icon size={14} />{/if}</span>
                    <span class="mi-label">{mi.label}</span>
                    {#if mi.shortcut}
                      <span class="shortcut">{mi.shortcut}</span>
                    {/if}
                  </button>
                {/if}
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </nav>
    <div class="topbar-right">
      <button class="icon-btn" onclick={() => handleOpenImage()} title="Open Image (Ctrl+O)"><FolderOpen size={15} /></button>
      <button class="icon-btn" onclick={() => handleSave()} title="Save (Ctrl+S)"><Save size={15} /></button>
      <button class="icon-btn" onclick={() => modals.exportOpen = true} title="Export (Ctrl+E)"><Download size={15} /></button>
      <button class="share-btn" onclick={() => modals.exportOpen = true}>
        <Share size={14} />
        Share
      </button>
      <button class="icon-btn" onclick={() => { modals.notificationsOpen = !modals.notificationsOpen; ui.addNotification('Welcome to ReImaage!', 'info'); }} title="Notifications">
        <Bell size={16} />
        {#if ui.notifications.length > 0}
          <span class="notif-badge"></span>
        {/if}
      </button>
      <button class="icon-btn avatar-btn" title="Account"><User size={16} /></button>
    </div>
  </div>

  <div class="context-bar">
    <div class="context-left">
      <button class="icon-btn sm" onclick={() => editor.undo()} title="Undo (Ctrl+Z)" class:disabled={!editor.canUndo}>
        <Undo2 size={14} />
      </button>
      <button class="icon-btn sm" onclick={() => editor.redo()} title="Redo (Ctrl+Shift+Z)" class:disabled={!editor.canRedo}>
        <Redo2 size={14} />
      </button>
      <div class="ctx-sep"></div>

      {#if editor.activeTool === 'text'}
        <select class="ctx-select font-sel" value={editor.toolOptions.text.fontFamily}
          onchange={(e) => editor.updateToolOption('text', 'fontFamily', (e.target as HTMLSelectElement).value)}>
          {#each allFonts as f}<option value={f}>{f}</option>{/each}
        </select>
        <select class="ctx-select num-sel" value={editor.toolOptions.text.fontSize}
          onchange={(e) => editor.updateToolOption('text', 'fontSize', parseInt((e.target as HTMLSelectElement).value))}>
          {#each [8,10,12,14,16,18,20,24,28,32,36,48,64,72,96,120,144,192,288,384,512] as s}
            <option value={s}>{s}px</option>
          {/each}
        </select>
        <select class="ctx-select num-sel" value={editor.toolOptions.text.fontWeight}
          onchange={(e) => editor.updateToolOption('text', 'fontWeight', (e.target as HTMLSelectElement).value)}>
          {#each fontWeights as w}<option value={w.value}>{w.label}</option>{/each}
        </select>
        <div class="ctx-sep"></div>
        <ColorPicker value={editor.toolOptions.text.color} label="Fill"
          onchange={(v) => editor.updateToolOption('text', 'color', v)} />
        <ColorPicker value={editor.toolOptions.text.strokeColor} label="Stroke"
          onchange={(v) => editor.updateToolOption('text', 'strokeColor', v)} />
        <label class="ctx-label">Stroke</label>
        <input type="number" min="0" max="100" value={editor.toolOptions.text.strokeWidth}
          oninput={(e) => editor.updateToolOption('text', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />
        <div class="ctx-sep"></div>
        <button class="icon-btn sm" class:active={editor.toolOptions.text.italic}
          onclick={() => editor.updateToolOption('text', 'italic', !editor.toolOptions.text.italic)} title="Italic">
          <Italic size={14} />
        </button>
        <button class="icon-btn sm" class:active={editor.toolOptions.text.underline}
          onclick={() => editor.updateToolOption('text', 'underline', !editor.toolOptions.text.underline)} title="Underline">
          <Underline size={14} />
        </button>
        <button class="icon-btn sm" class:active={editor.toolOptions.text.vertical}
          onclick={() => editor.updateToolOption('text', 'vertical', !editor.toolOptions.text.vertical)} title="Vertical Text">
          <AlignVerticalSpaceAround size={14} />
        </button>
        <div class="ctx-sep"></div>
        <button class="ctx-btn" onclick={() => fontFileInput?.click()}>Upload Font</button>
        <input bind:this={fontFileInput} type="file" accept=".ttf,.otf,.woff,.woff2" multiple
          onchange={handleFontUpload} class="hidden" />
        <button class="ctx-btn" onclick={loadSystemFonts}>Load Local Fonts</button>

      {:else if editor.activeTool === 'brush'}
        <label class="ctx-label">Size</label>
        <input type="range" min="1" max="500" value={editor.toolOptions.brush.size}
          oninput={(e) => editor.updateToolOption('brush', 'size', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.size}px</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label">Opacity</label>
        <input type="range" min="0" max="100" value={editor.toolOptions.brush.opacity}
          oninput={(e) => editor.updateToolOption('brush', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.opacity}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label">Flow</label>
        <input type="range" min="0" max="100" value={editor.toolOptions.brush.flow}
          oninput={(e) => editor.updateToolOption('brush', 'flow', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.flow}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label">Hardness</label>
        <input type="range" min="0" max="100" value={editor.toolOptions.brush.hardness}
          oninput={(e) => editor.updateToolOption('brush', 'hardness', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.hardness}%</span>
        <div class="ctx-sep"></div>
        <ColorPicker value={editor.fgColor} label="Color" onchange={(v) => editor.fgColor = v} />

      {:else if editor.activeTool === 'eraser'}
        <label class="ctx-label">Size</label>
        <input type="range" min="1" max="500" value={editor.toolOptions.eraser.size}
          oninput={(e) => editor.updateToolOption('eraser', 'size', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.eraser.size}px</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label">Opacity</label>
        <input type="range" min="0" max="100" value={editor.toolOptions.eraser.opacity}
          oninput={(e) => editor.updateToolOption('eraser', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.eraser.opacity}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label">Hardness</label>
        <input type="range" min="0" max="100" value={editor.toolOptions.eraser.hardness}
          oninput={(e) => editor.updateToolOption('eraser', 'hardness', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.eraser.hardness}%</span>

      {:else if editor.activeTool === 'shape'}
        <select class="ctx-select" value={editor.toolOptions.shape.shapeType}
          onchange={(e) => editor.updateToolOption('shape', 'shapeType', (e.target as HTMLSelectElement).value)}>
          <option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option><option value="line">Line</option>
        </select>
        <div class="ctx-sep"></div>
        <ColorPicker value={editor.toolOptions.shape.fill} label="Fill" onchange={(v) => editor.updateToolOption('shape', 'fill', v)} />
        <ColorPicker value={editor.toolOptions.shape.stroke} label="Stroke" onchange={(v) => editor.updateToolOption('shape', 'stroke', v)} />
        <label class="ctx-label">Stroke</label>
        <input type="number" min="0" max="100" value={editor.toolOptions.shape.strokeWidth}
          oninput={(e) => editor.updateToolOption('shape', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />

      {:else if editor.activeTool === 'crop'}
        <button class="icon-btn sm" class:active={editor.toolOptions.crop.lockAspect}
          onclick={() => editor.updateToolOption('crop', 'lockAspect', !editor.toolOptions.crop.lockAspect)} title="Lock aspect">
          {#if editor.toolOptions.crop.lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
        </button>
        <select class="ctx-select"
          onchange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            if (v === 'free') { editor.updateToolOption('crop', 'aspectW', 0); editor.updateToolOption('crop', 'aspectH', 0); }
            else { const [w,h] = v.split(':').map(Number); editor.updateToolOption('crop', 'aspectW', w); editor.updateToolOption('crop', 'aspectH', h); }
          }}>
          <option value="free">Free</option><option value="1:1">1:1</option><option value="4:3">4:3</option>
          <option value="16:9">16:9</option><option value="3:2">3:2</option><option value="9:16">9:16</option>
        </select>
        <div class="ctx-sep"></div>
        <label class="ctx-label">W</label>
        <input type="number" min="1" value={editor.toolOptions.crop.aspectW || ''} placeholder="Auto"
          oninput={(e) => editor.updateToolOption('crop', 'aspectW', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />
        <label class="ctx-label">H</label>
        <input type="number" min="1" value={editor.toolOptions.crop.aspectH || ''} placeholder="Auto"
          oninput={(e) => editor.updateToolOption('crop', 'aspectH', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />

      {:else if editor.activeTool === 'move'}
        <button class="icon-btn sm" class:active={editor.autoSelect} onclick={() => editor.autoSelect = !editor.autoSelect} title="Auto-Select">
          <MousePointer2 size={14} />
        </button>
        <span class="ctx-label">Auto-Select</span>
        <div class="ctx-sep"></div>
        <button class="icon-btn sm" class:active={editor.showTransformControls}
          onclick={() => editor.showTransformControls = !editor.showTransformControls} title="Transform Controls">
          <Maximize2 size={14} />
        </button>
        <span class="ctx-label">Transform</span>
        <div class="ctx-sep"></div>
        <button class="icon-btn sm" onclick={() => alignLayer('left')} title="Align Left"><AlignStartVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => alignLayer('center-h')} title="Align Center Horizontal"><AlignCenterVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => alignLayer('right')} title="Align Right"><AlignEndVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => alignLayer('top')} title="Align Top"><AlignStartHorizontal size={14} /></button>
        <button class="icon-btn sm" onclick={() => alignLayer('center-v')} title="Align Center Vertical"><AlignCenterHorizontal size={14} /></button>
        <button class="icon-btn sm" onclick={() => alignLayer('bottom')} title="Align Bottom"><AlignEndHorizontal size={14} /></button>

      {:else if editor.activeTool === 'marquee'}
        <select class="ctx-select" value={editor.toolOptions.marquee.style}
          onchange={(e) => editor.updateToolOption('marquee', 'style', (e.target as HTMLSelectElement).value)}>
          <option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option>
        </select>
        <div class="ctx-sep"></div>
        <div class="sel-mode-group">
          <button class="icon-btn sm" class:active={editor.selectionMode === 'replace'} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'add'} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'subtract'} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'intersect'} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
            <span class="mode-icon">⬚∩</span>
          </button>
        </div>

      {:else if editor.activeTool === 'lasso'}
        <div class="sel-mode-group">
          <button class="icon-btn sm" class:active={editor.selectionMode === 'replace'} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'add'} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'subtract'} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'intersect'} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
            <span class="mode-icon">⬚∩</span>
          </button>
        </div>

      {:else if editor.activeTool === 'magic-wand'}
        <div class="sel-mode-group">
          <button class="icon-btn sm" class:active={editor.selectionMode === 'replace'} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'add'} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'subtract'} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class="icon-btn sm" class:active={editor.selectionMode === 'intersect'} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
            <span class="mode-icon">⬚∩</span>
          </button>
        </div>

      {:else if editor.activeTool === 'eyedropper'}
        <span class="ctx-label">Click on canvas to pick a color</span>
        <div class="ctx-sep"></div>
        <ColorPicker value={editor.fgColor} label="Picked" onchange={(v) => editor.fgColor = v} />

      {:else if editor.activeTool === 'hand'}
        <span class="ctx-label">Click and drag to pan. Hold Space for temporary hand tool.</span>

      {:else if editor.activeTool === 'zoom'}
        <span class="ctx-label">Click to zoom in. Alt+Click to zoom out. Scroll to zoom.</span>

      {:else}
        <span class="ctx-label">Select a tool</span>
      {/if}
    </div>
    <div class="context-right">
      <select class="ctx-select" bind:value={editor.contextBlendMode}>
        <option>Normal</option><option>Multiply</option><option>Screen</option>
        <option>Overlay</option><option>Darken</option><option>Lighten</option>
        <option>Color Dodge</option><option>Color Burn</option><option>Hard Light</option>
        <option>Soft Light</option><option>Difference</option><option>Exclusion</option>
        <option>Hue</option><option>Saturation</option><option>Color</option>
        <option>Luminosity</option>
      </select>
      <div class="ctx-sep"></div>
      <span class="ctx-label">Opacity:</span>
      <input type="range" min="0" max="100" value={editor.contextOpacity}
        oninput={(e) => { editor.contextOpacity = parseInt((e.target as HTMLInputElement).value); }}
        class="opacity-slider" />
      <span class="ctx-value">{editor.contextOpacity}%</span>
    </div>
  </div>
</header>

<style>
  .topbar { background: var(--bg-panel); border-bottom: 1px solid var(--border); user-select: none; flex-shrink: 0; position: relative; z-index: 100; }
  .topbar-main { display: flex; align-items: center; height: var(--topbar-height); padding: 0 12px; gap: 4px; }
  .logo-area { display: flex; align-items: center; gap: 6px; margin-right: 12px; flex-shrink: 0; }
  .logo-icon { width: 22px; height: 22px; background: var(--accent); border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; }
  .logo-text { font-weight: 600; font-size: 14px; color: var(--text-primary); letter-spacing: -0.3px; }
  .menu-items { display: flex; gap: 0; }
  .menu-wrapper { position: relative; }
  .menu-item { padding: 4px 8px; font-size: 12px; color: var(--text-secondary); border-radius: var(--radius-sm); transition: all 0.12s; }
  .menu-item:hover, .menu-item.active { color: var(--text-primary); background: var(--bg-elevated); }
  .dropdown { position: absolute; top: 100%; left: 0; min-width: 230px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 4px 0; z-index: 200; }
  .dropdown-item { display: flex; align-items: center; width: 100%; padding: 5px 12px; font-size: 12px; color: var(--text-secondary); text-align: left; gap: 8px; }
  .dropdown-item:hover { background: var(--bg-elevated); color: var(--text-primary); }
  .dropdown-item.disabled { color: var(--text-muted); pointer-events: none; }
  .dropdown-submenu { position: relative; }
  .dropdown-submenu .submenu { display: none; position: absolute; left: 100%; top: -4px; min-width: 200px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 4px 0; }
  .dropdown-submenu:hover .submenu { display: block; }
  .mi-arrow { margin-left: auto; display: flex; align-items: center; color: var(--text-muted); }
  .mi-icon { display: flex; align-items: center; width: 16px; flex-shrink: 0; color: var(--text-muted); }
  .dropdown-item:hover .mi-icon { color: var(--text-secondary); }
  .mi-label { flex: 1; }
  .shortcut { font-size: 11px; color: var(--text-muted); margin-left: auto; }
  .sep { height: 1px; background: var(--border); margin: 4px 0; }
  .topbar-right { display: flex; align-items: center; gap: 4px; margin-left: auto; }
  .share-btn { display: flex; align-items: center; gap: 5px; padding: 5px 14px; background: var(--accent); color: white; border-radius: var(--radius-md); font-size: 12px; font-weight: 500; transition: background 0.15s; }
  .share-btn:hover { background: var(--accent-strong); }
  .icon-btn { display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: var(--radius-sm); color: var(--text-secondary); transition: all 0.12s; position: relative; }
  .icon-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .icon-btn.sm { width: 26px; height: 26px; }
  .icon-btn.disabled { opacity: 0.3; pointer-events: none; }
  .notif-badge { position: absolute; top: 2px; right: 2px; width: 8px; height: 8px; background: var(--danger); border-radius: 50%; font-size: 0; }
  .avatar-btn { border: 1px solid var(--border); }
  .context-bar { display: flex; align-items: center; height: var(--contextbar-height); padding: 0 12px; gap: 8px; border-top: 1px solid var(--border); overflow-x: auto; }
  .context-left, .context-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .context-right { margin-left: auto; }
  .ctx-sep { width: 1px; height: 16px; background: var(--border); margin: 0 2px; flex-shrink: 0; }
  .ctx-label { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
  .ctx-val { font-size: 11px; color: var(--text-secondary); min-width: 32px; text-align: right; }
  .ctx-value { font-size: 11px; color: var(--text-secondary); min-width: 32px; text-align: right; }
  .ctx-select { height: 24px; font-size: 11px; padding: 0 6px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); outline: none; }
  .ctx-select:focus { border-color: var(--accent); }
  .font-sel { min-width: 130px; }
  .num-sel { min-width: 60px; }
  .ctx-num { width: 48px; height: 24px; font-size: 11px; padding: 0 4px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); outline: none; text-align: center; }
  .ctx-num:focus { border-color: var(--accent); }
  .ctx-slider { width: 70px; }
  .ctx-btn { padding: 3px 8px; font-size: 11px; color: var(--text-secondary); border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-elevated); cursor: pointer; white-space: nowrap; }
  .ctx-btn:hover { border-color: var(--accent); color: var(--text-primary); }
  .opacity-slider { width: 80px; }
  .hidden { display: none; }
  :global(.icon-btn.active) { color: var(--accent) !important; background: var(--accent-dim) !important; }
  .sel-mode-group { display: flex; gap: 2px; }
  .mode-icon { font-size: 11px; font-weight: 600; }
</style>
