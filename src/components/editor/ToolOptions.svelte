<script lang="ts">
  /** Settings of the active tool, shown in the bar under the menu and in the mobile editor. */
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { addFonts } from '../../services/userFonts';
  import ColorPicker from './ColorPicker.svelte';
  import {
    AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical, AlignVerticalSpaceAround, Italic, Link, Maximize2, MousePointer2, Underline, Unlink,
  } from '@lucide/svelte';

  /** `modes` shows the buttons that combine selections. */
  let { modes = true }: { modes?: boolean } = $props();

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
    addFonts(Array.from(input.files ?? []));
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

  const alignments = [
    { value: 'left', label: 'Align Text Left', icon: AlignLeft },
    { value: 'center', label: 'Center Text', icon: AlignCenter },
    { value: 'right', label: 'Align Text Right', icon: AlignRight },
  ];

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

{#snippet selectionModes()}
  {#if modes}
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
  {/if}
{/snippet}

{#snippet slider(tool: string, key: string, label: string, max: number, unit: string)}
  <label class="ctx-label" for="{tool}-{key}">{label}</label>
  <input id="{tool}-{key}" type="range" min="0" {max} value={editor.toolOptions[tool][key]}
    oninput={(e) => editor.updateToolOption(tool, key, parseInt(e.currentTarget.value))} class="ctx-slider" />
  <span class="ctx-val">{editor.toolOptions[tool][key]}{unit}</span>
{/snippet}

{#snippet toggle(tool: string, key: string, label: string, title: string)}
  <label class="ctx-label ctx-check" {title}>
    <input type="checkbox" checked={editor.toolOptions[tool][key]} onchange={(e) => editor.updateToolOption(tool, key, e.currentTarget.checked)} />{label}
  </label>
{/snippet}

{#snippet similarOptions(tool: string)}
  {@render slider(tool, 'tolerance', 'Tolerance', 255, '')}
  {@render toggle(tool, 'contiguous', 'Contiguous', 'Only the area connected to the clicked place')}
  {@render toggle(tool, 'sampleAll', 'All Layers', 'Compare colors in the whole picture instead of the active layer')}
{/snippet}

{#if editor.activeTool === 'text'}
  <select class="ctx-select font-sel" value={editor.toolOptions.text.fontFamily}
    onchange={(e) => editor.setTextStyle('fontFamily', (e.target as HTMLSelectElement).value)}>
    {#each allFonts as f}<option value={f}>{f}</option>{/each}
  </select>
  <select class="ctx-select num-sel" value={editor.toolOptions.text.fontSize}
    onchange={(e) => editor.setTextStyle('fontSize', parseInt((e.target as HTMLSelectElement).value))}>
    {#each [8,10,12,14,16,18,20,24,28,32,36,48,64,72,96,120,144,192,288,384,512] as s}
      <option value={s}>{s}px</option>
    {/each}
  </select>
  <select class="ctx-select num-sel" value={editor.toolOptions.text.fontWeight}
    onchange={(e) => editor.setTextStyle('fontWeight', (e.target as HTMLSelectElement).value)}>
    {#each fontWeights as w}<option value={w.value}>{w.label}</option>{/each}
  </select>
  <div class="ctx-sep"></div>
  <ColorPicker value={editor.toolOptions.text.color} label="Fill"
    onchange={(v) => editor.setTextStyle('color', v)} />
  <ColorPicker value={editor.toolOptions.text.strokeColor} label="Stroke"
    onchange={(v) => editor.setTextStyle('strokeColor', v)} />
  <label class="ctx-label" for="text-stroke-width">Stroke</label>
  <input id="text-stroke-width" type="number" min="0" max="100" value={editor.toolOptions.text.strokeWidth}
    oninput={(e) => editor.setTextStyle('strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
    class="ctx-num" />
  <div class="ctx-sep"></div>
  <button class={['icon-btn sm', { active: editor.toolOptions.text.italic }]}
    onclick={() => editor.setTextStyle('italic', !editor.toolOptions.text.italic)} title="Italic">
    <Italic size={14} />
  </button>
  <button class={['icon-btn sm', { active: editor.toolOptions.text.underline }]}
    onclick={() => editor.setTextStyle('underline', !editor.toolOptions.text.underline)} title="Underline">
    <Underline size={14} />
  </button>
  <button class={['icon-btn sm', { active: editor.toolOptions.text.vertical }]}
    onclick={() => editor.setTextStyle('vertical', !editor.toolOptions.text.vertical)} title="Vertical Text">
    <AlignVerticalSpaceAround size={14} />
  </button>
  <div class="ctx-sep"></div>
  {#each alignments as { value, label, icon: Icon }}
    <button class={['icon-btn sm', { active: (editor.toolOptions.text.align ?? 'left') === value }]}
      onclick={() => editor.setTextStyle('align', value)} title={label}>
      <Icon size={14} />
    </button>
  {/each}
  <div class="ctx-sep"></div>
  <button class="ctx-btn" onclick={() => fontFileInput?.click()}>Upload Font</button>
  <input bind:this={fontFileInput} type="file" accept=".ttf,.otf,.woff,.woff2" multiple
    onchange={handleFontUpload} class="hidden" />
  <button class="ctx-btn" onclick={loadSystemFonts}>Load Local Fonts</button>

{:else if editor.activeTool === 'brush' || editor.activeTool === 'clone' || editor.activeTool === 'healing'}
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
  {:else}
    <div class="ctx-sep"></div>
    {@render toggle('clone', 'aligned', 'Aligned', 'Keep the same distance to the source for every stroke')}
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
  {@render selectionModes()}

{:else if editor.activeTool === 'lasso'}
  <select class="ctx-select" aria-label="Lasso type" value={editor.toolOptions.lasso.style}
    onchange={(e) => editor.updateToolOption('lasso', 'style', e.currentTarget.value)}>
    <option value="freehand">Freehand</option><option value="polygon">Polygonal</option>
  </select>
  <div class="ctx-sep"></div>
  {@render selectionModes()}

{:else if editor.activeTool === 'magic-wand'}
  {@render selectionModes()}
  {#if modes}<div class="ctx-sep"></div>{/if}
  {@render similarOptions('magic-wand')}

{:else if editor.activeTool === 'bucket'}
  {@render slider('bucket', 'opacity', 'Opacity', 100, '%')}
  <div class="ctx-sep"></div>
  {@render similarOptions('bucket')}
  <div class="ctx-sep"></div>
  <ColorPicker value={editor.fgColor} label="Color" onchange={(v) => editor.fgColor = v} />

{:else if editor.activeTool === 'gradient'}
  <select class="ctx-select" aria-label="Gradient type" value={editor.toolOptions.gradient.type}
    onchange={(e) => editor.updateToolOption('gradient', 'type', e.currentTarget.value)}>
    <option value="linear">Linear</option><option value="radial">Radial</option>
  </select>
  <select class="ctx-select" aria-label="Gradient colors" value={editor.toolOptions.gradient.fill}
    onchange={(e) => editor.updateToolOption('gradient', 'fill', e.currentTarget.value)}>
    <option value="fg-bg">Foreground to Background</option><option value="fg-transparent">Foreground to Transparent</option>
  </select>
  <div class="ctx-sep"></div>
  <ColorPicker value={editor.fgColor} label="From" onchange={(v) => editor.fgColor = v} />
  {#if editor.toolOptions.gradient.fill === 'fg-bg'}
    <ColorPicker value={editor.bgColor} label="To" onchange={(v) => editor.bgColor = v} />
  {/if}
  <div class="ctx-sep"></div>
  {@render slider('gradient', 'opacity', 'Opacity', 100, '%')}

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

<style>
  .icon-btn { display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: var(--radius-sm); color: var(--text-secondary); transition: all 0.12s; position: relative; }
  .icon-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .icon-btn.sm { width: 26px; height: 26px; }
  .ctx-sep { width: 1px; height: 16px; background: var(--border); margin: 0 2px; flex-shrink: 0; }
  .ctx-label { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
  .ctx-val { font-size: 11px; color: var(--text-secondary); min-width: 32px; text-align: right; }
  .ctx-select { height: 24px; font-size: 11px; padding: 0 6px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); outline: none; }
  .ctx-select:focus { border-color: var(--accent); }
  .font-sel { min-width: 130px; }
  .num-sel { min-width: 60px; }
  .ctx-num { width: 48px; height: 24px; font-size: 11px; padding: 0 4px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); outline: none; text-align: center; }
  .ctx-num:focus { border-color: var(--accent); }
  .ctx-slider { width: 70px; }
  .ctx-btn { padding: 3px 8px; font-size: 11px; color: var(--text-secondary); border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-elevated); cursor: pointer; white-space: nowrap; }
  .ctx-btn:hover { border-color: var(--accent); color: var(--text-primary); }
  .hidden { display: none; }
  .sel-mode-group { display: flex; gap: 2px; }
  .mode-icon { font-size: 11px; font-weight: 600; }
  .ctx-check input { color-scheme: dark; }
  .ctx-check { display: flex; align-items: center; gap: 4px; cursor: pointer; }
</style>
