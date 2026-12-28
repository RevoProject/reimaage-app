<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { menuDefinitions, type MenuItem } from '../../data/menuDefinitions';
  import { runAction } from '../../services/actions';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import CommandSearch from './CommandSearch.svelte';
  import type { Command } from '../../services/commandSearch';
  import { tools } from '../../data/tools';
  import {
    Share, Bell, User, Undo2, Redo2, FolderOpen, Save, Download, Maximize2, MousePointer2, ChevronRight,
    Link, Unlink, Italic, Underline, AlignVerticalSpaceAround,
    AlignStartVertical, AlignCenterVertical, AlignEndVertical,
    AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  } from '@lucide/svelte';

  let openMenu = $state<string | null>(null);
  let fontFileInput: HTMLInputElement | undefined = $state();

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
        }).catch(() => ui.notify(`"${file.name}" is not a usable font.`, 'error'));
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
      }).catch(() => ui.notify('The browser did not allow access to local fonts.', 'error'));
    } else {
      ui.notify('This browser cannot list local fonts. Use Upload Font instead.', 'info');
    }
  }

  function toggleMenu(name: string) { openMenu = openMenu === name ? null : name; }
  function closeMenu() { openMenu = null; }

  function handleAction(action: string | undefined) {
    closeMenu();
    if (action) runAction(action);
  }

  // Search index built from the menus and tools, so new entries are searchable automatically.
  const searchableCommands: Command[] = (() => {
    const found = new Map<string, Command>();
    const add = (item: MenuItem, group: string) => {
      if (item.mobileOnly) return;
      if (item.children) { item.children.forEach(child => add(child, `${group} › ${item.label}`)); return; }
      if (!item.action || found.has(item.action)) return;
      found.set(item.action, { id: item.action, label: item.label, group, shortcut: item.shortcut, icon: item.icon });
    };
    for (const tool of tools) {
      found.set(`tool:${tool.id}`, { id: `tool:${tool.id}`, label: `${tool.label} Tool`, group: 'Tools', shortcut: tool.shortcut });
    }
    for (const menu of menuDefinitions) menu.items.forEach(item => add(item, menu.name));
    return [...found.values()];
  })();

  const cropRatio = $derived.by(() => {
    const { lockAspect, aspectW, aspectH } = editor.toolOptions.crop;
    const ratio = `${aspectW}:${aspectH}`;
    if (!lockAspect || !aspectW || !aspectH) return 'free';
    return ['1:1', '4:3', '16:9', '3:2', '9:16'].includes(ratio) ? ratio : 'custom';
  });

  function setCropRatio(value: string) {
    const [w, h] = value === 'free' ? [0, 0] : value.split(':').map(Number);
    editor.toolOptions = { ...editor.toolOptions, crop: { lockAspect: value !== 'free', aspectW: w, aspectH: h } };
  }

  function setCropSide(side: 'aspectW' | 'aspectH', value: number) {
    const crop = { ...editor.toolOptions.crop, [side]: value };
    editor.toolOptions = { ...editor.toolOptions, crop: { ...crop, lockAspect: crop.aspectW > 0 && crop.aspectH > 0 } };
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="topbar" onclick={closeMenu} onkeydown={(e) => { if (e.key === "Escape") closeMenu(); }}>
  <div class="topbar-main">
    <div class="logo-area">
      <span class="logo-icon">R</span>
      <span class="logo-text">ReImaage</span>
    </div>
    <nav class="menu-items">
      {#each menuDefinitions as { name: item, items }}
        <div class="menu-wrapper">
          <button class={['menu-item', { active: openMenu === item }]}
            onclick={(e) => { e.stopPropagation(); toggleMenu(item); }}>
            {item}
          </button>
          {#if openMenu === item}
            <div class="dropdown" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
              {#each items.filter(i => !i.mobileOnly) as mi}
                {#if mi.type === 'separator'}
                  <div class="sep"></div>
                {:else if mi.children}
                  <div class="dropdown-submenu">
                    <button class="dropdown-item">
                      <span class="mi-icon"><ChevronRight size={14} /></span>
                      <span class="mi-label">{mi.label}</span>
                      <span class="mi-arrow"><ChevronRight size={12} /></span>
                    </button>
                    <div class="submenu">
                      {#each mi.children as child}
                        <button class="dropdown-item"
                          onclick={() => handleAction(child.action)}>
                          <span class="mi-label">{child.label}</span>
                          {#if child.shortcut}
                            <span class="shortcut">{child.shortcut}</span>
                          {/if}
                        </button>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <button class="dropdown-item"
                    onclick={() => handleAction(mi.action)}>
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
    <CommandSearch commands={searchableCommands} onrun={(command) => runAction(command.id)} onopen={closeMenu} />
    <div class="topbar-right">
      <button class="icon-btn" onclick={() => runAction('open-image')} title="Open Image (Ctrl+O)"><FolderOpen size={15} /></button>
      <button class="icon-btn" onclick={() => runAction('save')} title="Save (Ctrl+S)"><Save size={15} /></button>
      <button class="icon-btn" onclick={() => modals.exportOpen = true} title="Export (Ctrl+E)"><Download size={15} /></button>
      <button class="share-btn" onclick={() => runAction('share')}>
        <Share size={14} />
        Share
      </button>
      <button class="icon-btn" onclick={() => { modals.notificationsOpen = !modals.notificationsOpen; }} title="Notifications">
        <Bell size={16} />
        {#if ui.notifications.length > 0}
          <span class="notif-badge"></span>
        {/if}
      </button>
      <button class="icon-btn avatar-btn" title="Account" onclick={() => ui.notify('ReImaage has no accounts. Your work stays on this device.', 'info')}><User size={16} /></button>
    </div>
  </div>

  <div class="context-bar">
    <div class="context-left">
      <button class={['icon-btn sm', { disabled: !editor.canUndo }]} onclick={() => editor.undo()} title="Undo (Ctrl+Z)">
        <Undo2 size={14} />
      </button>
      <button class={['icon-btn sm', { disabled: !editor.canRedo }]} onclick={() => editor.redo()} title="Redo (Ctrl+Shift+Z)">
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
        <label class="ctx-label" for="text-stroke-width">Stroke</label>
        <input id="text-stroke-width" type="number" min="0" max="100" value={editor.toolOptions.text.strokeWidth}
          oninput={(e) => editor.updateToolOption('text', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />
        <div class="ctx-sep"></div>
        <button class={['icon-btn sm', { active: editor.toolOptions.text.italic }]}
          onclick={() => editor.updateToolOption('text', 'italic', !editor.toolOptions.text.italic)} title="Italic">
          <Italic size={14} />
        </button>
        <button class={['icon-btn sm', { active: editor.toolOptions.text.underline }]}
          onclick={() => editor.updateToolOption('text', 'underline', !editor.toolOptions.text.underline)} title="Underline">
          <Underline size={14} />
        </button>
        <button class={['icon-btn sm', { active: editor.toolOptions.text.vertical }]}
          onclick={() => editor.updateToolOption('text', 'vertical', !editor.toolOptions.text.vertical)} title="Vertical Text">
          <AlignVerticalSpaceAround size={14} />
        </button>
        <div class="ctx-sep"></div>
        <button class="ctx-btn" onclick={() => fontFileInput?.click()}>Upload Font</button>
        <input bind:this={fontFileInput} type="file" accept=".ttf,.otf,.woff,.woff2" multiple
          onchange={handleFontUpload} class="hidden" />
        <button class="ctx-btn" onclick={loadSystemFonts}>Load Local Fonts</button>

      {:else if editor.activeTool === 'brush' || editor.activeTool === 'clone'}
        <label class="ctx-label" for="ctx-brush-size">Size</label>
        <input id="ctx-brush-size" type="range" min="1" max="500" value={editor.toolOptions.brush.size}
          oninput={(e) => editor.updateToolOption('brush', 'size', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.size}px</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="ctx-brush-opacity">Opacity</label>
        <input id="ctx-brush-opacity" type="range" min="0" max="100" value={editor.toolOptions.brush.opacity}
          oninput={(e) => editor.updateToolOption('brush', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.opacity}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="ctx-brush-flow">Flow</label>
        <input id="ctx-brush-flow" type="range" min="0" max="100" value={editor.toolOptions.brush.flow}
          oninput={(e) => editor.updateToolOption('brush', 'flow', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.flow}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="ctx-brush-hardness">Hardness</label>
        <input id="ctx-brush-hardness" type="range" min="0" max="100" value={editor.toolOptions.brush.hardness}
          oninput={(e) => editor.updateToolOption('brush', 'hardness', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.brush.hardness}%</span>
        {#if editor.activeTool === 'brush'}
          <div class="ctx-sep"></div>
          <ColorPicker value={editor.fgColor} label="Color" onchange={(v) => editor.fgColor = v} />
        {/if}

      {:else if editor.activeTool === 'eraser'}
        <label class="ctx-label" for="eraser-size">Size</label>
        <input id="eraser-size" type="range" min="1" max="500" value={editor.toolOptions.eraser.size}
          oninput={(e) => editor.updateToolOption('eraser', 'size', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.eraser.size}px</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="eraser-opacity">Opacity</label>
        <input id="eraser-opacity" type="range" min="0" max="100" value={editor.toolOptions.eraser.opacity}
          oninput={(e) => editor.updateToolOption('eraser', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="ctx-slider" />
        <span class="ctx-val">{editor.toolOptions.eraser.opacity}%</span>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="eraser-hardness">Hardness</label>
        <input id="eraser-hardness" type="range" min="0" max="100" value={editor.toolOptions.eraser.hardness}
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
        <label class="ctx-label" for="shape-stroke-width">Stroke</label>
        <input id="shape-stroke-width" type="number" min="0" max="100" value={editor.toolOptions.shape.strokeWidth}
          oninput={(e) => editor.updateToolOption('shape', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
          class="ctx-num" />

      {:else if editor.activeTool === 'crop'}
        <button class={['icon-btn sm', { active: editor.toolOptions.crop.lockAspect }]}
          onclick={() => editor.updateToolOption('crop', 'lockAspect', !editor.toolOptions.crop.lockAspect)} title="Lock aspect">
          {#if editor.toolOptions.crop.lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
        </button>
        <select class="ctx-select" value={cropRatio} onchange={(e) => setCropRatio(e.currentTarget.value)}>
          <option value="free">Free</option><option value="1:1">1:1</option><option value="4:3">4:3</option>
          <option value="16:9">16:9</option><option value="3:2">3:2</option><option value="9:16">9:16</option>
          {#if cropRatio === 'custom'}<option value="custom">Custom</option>{/if}
        </select>
        <div class="ctx-sep"></div>
        <label class="ctx-label" for="crop-aspect-w">W</label>
        <input id="crop-aspect-w" type="number" min="1" value={editor.toolOptions.crop.aspectW || ''} placeholder="Auto"
          oninput={(e) => setCropSide('aspectW', parseInt(e.currentTarget.value) || 0)}
          class="ctx-num" />
        <label class="ctx-label" for="crop-aspect-h">H</label>
        <input id="crop-aspect-h" type="number" min="1" value={editor.toolOptions.crop.aspectH || ''} placeholder="Auto"
          oninput={(e) => setCropSide('aspectH', parseInt(e.currentTarget.value) || 0)}
          class="ctx-num" />

      {:else if editor.activeTool === 'move'}
        <button class={['icon-btn sm', { active: editor.autoSelect }]} onclick={() => editor.autoSelect = !editor.autoSelect} title="Auto-Select">
          <MousePointer2 size={14} />
        </button>
        <span class="ctx-label">Auto-Select</span>
        <div class="ctx-sep"></div>
        <button class={['icon-btn sm', { active: editor.showTransformControls }]}
          onclick={() => editor.showTransformControls = !editor.showTransformControls} title="Transform Controls">
          <Maximize2 size={14} />
        </button>
        <span class="ctx-label">Transform</span>
        <div class="ctx-sep"></div>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('left')} title="Align Left"><AlignStartVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('center-h')} title="Align Center Horizontal"><AlignCenterVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('right')} title="Align Right"><AlignEndVertical size={14} /></button>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('top')} title="Align Top"><AlignStartHorizontal size={14} /></button>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('center-v')} title="Align Center Vertical"><AlignCenterHorizontal size={14} /></button>
        <button class="icon-btn sm" onclick={() => editor.alignLayer('bottom')} title="Align Bottom"><AlignEndHorizontal size={14} /></button>

      {:else if editor.activeTool === 'marquee'}
        <select class="ctx-select" value={editor.toolOptions.marquee.style}
          onchange={(e) => editor.updateToolOption('marquee', 'style', (e.target as HTMLSelectElement).value)}>
          <option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option>
        </select>
        <div class="ctx-sep"></div>
        <div class="sel-mode-group">
          <button class={['icon-btn sm', { active: editor.selectionMode === 'replace' }]} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'add' }]} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'subtract' }]} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'intersect' }]} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
            <span class="mode-icon">⬚∩</span>
          </button>
        </div>

      {:else if editor.activeTool === 'lasso'}
        <div class="sel-mode-group">
          <button class={['icon-btn sm', { active: editor.selectionMode === 'replace' }]} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'add' }]} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'subtract' }]} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'intersect' }]} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
            <span class="mode-icon">⬚∩</span>
          </button>
        </div>

      {:else if editor.activeTool === 'magic-wand'}
        <div class="sel-mode-group">
          <button class={['icon-btn sm', { active: editor.selectionMode === 'replace' }]} onclick={() => editor.selectionMode = 'replace'} title="Replace">
            <span class="mode-icon">⬚</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'add' }]} onclick={() => editor.selectionMode = 'add'} title="Add to Selection">
            <span class="mode-icon">⬚+</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'subtract' }]} onclick={() => editor.selectionMode = 'subtract'} title="Subtract from Selection">
            <span class="mode-icon">⬚−</span>
          </button>
          <button class={['icon-btn sm', { active: editor.selectionMode === 'intersect' }]} onclick={() => editor.selectionMode = 'intersect'} title="Intersect">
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
  .dropdown-submenu { position: relative; }
  .dropdown-submenu .submenu { display: none; position: absolute; left: 100%; top: -4px; min-width: 200px; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); padding: 4px 0; }
  .dropdown-submenu:hover .submenu, .dropdown-submenu:focus-within .submenu { display: block; }
  .mi-arrow { margin-left: auto; display: flex; align-items: center; color: var(--text-muted); }
  .mi-icon { display: flex; align-items: center; width: 16px; flex-shrink: 0; color: var(--text-muted); }
  .dropdown-item:hover .mi-icon { color: var(--text-secondary); }
  .mi-label { flex: 1; }
  .shortcut { font-size: 11px; color: var(--text-muted); margin-left: auto; }
  .sep { height: 1px; background: var(--border); margin: 4px 0; }
  .topbar-right { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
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
