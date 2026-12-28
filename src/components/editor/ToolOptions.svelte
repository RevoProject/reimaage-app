<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import ColorPicker from './ColorPicker.svelte';
  import { Link, Unlink, Bold, Italic, Underline } from '@lucide/svelte';

  const systemFonts = [
    'Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Georgia', 'Courier New',
    'Verdana', 'Trebuchet MS', 'Impact', 'Comic Sans MS', 'Palatino',
    'Garamond', 'Bookman', 'Tahoma', 'Lucida Console', 'Monaco',
    'Courier', 'Lucida Sans', 'Optima', 'Futura', 'Century Gothic',
    'Consolas', 'Cambria', 'Calibri', 'Candara', 'Corbel',
  ];

  const fontWeights = [
    { label: 'Thin', value: '100' },
    { label: 'Light', value: '300' },
    { label: 'Regular', value: '400' },
    { label: 'Medium', value: '500' },
    { label: 'Semi Bold', value: '600' },
    { label: 'Bold', value: '700' },
    { label: 'Extra Bold', value: '800' },
    { label: 'Black', value: '900' },
  ];

  let fontFileInput: HTMLInputElement | undefined = $state();

  const allFonts = $derived([...systemFonts, ...editor.loadedFonts]);

  function handleFontUpload(e: Event) {
    const input = e.target as HTMLInputElement;
    const files = input.files;
    if (!files) return;
    for (const file of Array.from(files)) {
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
          if (!seen.has(font.family)) {
            seen.add(font.family);
            editor.addLoadedFont(font.family);
          }
        }
      }).catch(() => {});
    }
  }
</script>

<div class="tool-options-bar">
  {#if editor.activeTool === 'text'}
    <div class="opt-group">
      <select class="opt-select font-select" value={editor.toolOptions.text.fontFamily}
        onchange={(e) => editor.updateToolOption('text', 'fontFamily', (e.target as HTMLSelectElement).value)}>
        {#each allFonts as f}
          <option value={f}>{f}</option>
        {/each}
      </select>
    </div>
    <div class="opt-group">
      <select class="opt-select wide" value={editor.toolOptions.text.fontSize}
        onchange={(e) => editor.updateToolOption('text', 'fontSize', parseInt((e.target as HTMLSelectElement).value))}>
        {#each [8,10,12,14,16,18,20,24,28,32,36,48,64,72,96,120,144,192,288,384,512] as s}
          <option value={s}>{s}px</option>
        {/each}
      </select>
    </div>
    <div class="opt-group">
      <select class="opt-select" value={editor.toolOptions.text.fontWeight}
        onchange={(e) => editor.updateToolOption('text', 'fontWeight', (e.target as HTMLSelectElement).value)}>
        {#each fontWeights as w}
          <option value={w.value}>{w.label}</option>
        {/each}
      </select>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <ColorPicker value={editor.toolOptions.text.color} label="Fill"
        onchange={(v) => editor.updateToolOption('text', 'color', v)} />
    </div>
    <div class="opt-group">
      <ColorPicker value={editor.toolOptions.text.strokeColor} label="Stroke"
        onchange={(v) => editor.updateToolOption('text', 'strokeColor', v)} />
    </div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-text-stroke-width">Stroke W</label>
      <input id="tool-text-stroke-width" type="number" min="0" max="100" value={editor.toolOptions.text.strokeWidth}
        oninput={(e) => editor.updateToolOption('text', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
        class="opt-input num" />
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <button class={['opt-toggle', { active: editor.toolOptions.text.italic }]}
        onclick={() => editor.updateToolOption('text', 'italic', !editor.toolOptions.text.italic)} title="Italic">
        <Italic size={14} />
      </button>
      <button class={['opt-toggle', { active: editor.toolOptions.text.underline }]}
        onclick={() => editor.updateToolOption('text', 'underline', !editor.toolOptions.text.underline)} title="Underline">
        <Underline size={14} />
      </button>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <button class="opt-btn" onclick={() => fontFileInput?.click()} title="Upload font file">
        Upload Font
      </button>
      <input bind:this={fontFileInput} type="file" accept=".ttf,.otf,.woff,.woff2" multiple
        onchange={handleFontUpload} class="hidden" />
    </div>
    <div class="opt-group">
      <button class="opt-btn" onclick={loadSystemFonts} title="Load system-installed fonts">
        Load Local Fonts
      </button>
    </div>

  {:else if editor.activeTool === 'brush'}
    <div class="opt-group row">
      <label class="opt-label" for="tool-brush-size">Size</label>
      <input id="tool-brush-size" type="range" min="1" max="500" value={editor.toolOptions.brush.size}
        oninput={(e) => editor.updateToolOption('brush', 'size', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.brush.size}px</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-brush-opacity">Opacity</label>
      <input id="tool-brush-opacity" type="range" min="0" max="100" value={editor.toolOptions.brush.opacity}
        oninput={(e) => editor.updateToolOption('brush', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.brush.opacity}%</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-brush-flow">Flow</label>
      <input id="tool-brush-flow" type="range" min="0" max="100" value={editor.toolOptions.brush.flow}
        oninput={(e) => editor.updateToolOption('brush', 'flow', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.brush.flow}%</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-brush-hardness">Hardness</label>
      <input id="tool-brush-hardness" type="range" min="0" max="100" value={editor.toolOptions.brush.hardness}
        oninput={(e) => editor.updateToolOption('brush', 'hardness', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.brush.hardness}%</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <ColorPicker value={editor.fgColor} label="Color"
        onchange={(v) => editor.fgColor = v} />
    </div>

  {:else if editor.activeTool === 'eraser'}
    <div class="opt-group row">
      <label class="opt-label" for="tool-eraser-size">Size</label>
      <input id="tool-eraser-size" type="range" min="1" max="500" value={editor.toolOptions.eraser.size}
        oninput={(e) => editor.updateToolOption('eraser', 'size', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.eraser.size}px</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-eraser-opacity">Opacity</label>
      <input id="tool-eraser-opacity" type="range" min="0" max="100" value={editor.toolOptions.eraser.opacity}
        oninput={(e) => editor.updateToolOption('eraser', 'opacity', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.eraser.opacity}%</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-eraser-hardness">Hardness</label>
      <input id="tool-eraser-hardness" type="range" min="0" max="100" value={editor.toolOptions.eraser.hardness}
        oninput={(e) => editor.updateToolOption('eraser', 'hardness', parseInt((e.target as HTMLInputElement).value))} class="opt-slider" />
      <span class="opt-val">{editor.toolOptions.eraser.hardness}%</span>
    </div>

  {:else if editor.activeTool === 'shape'}
    <div class="opt-group">
      <select class="opt-select" value={editor.toolOptions.shape.shapeType}
        onchange={(e) => editor.updateToolOption('shape', 'shapeType', (e.target as HTMLSelectElement).value)}>
        <option value="rectangle">Rectangle</option>
        <option value="ellipse">Ellipse</option>
        <option value="line">Line</option>
      </select>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <ColorPicker value={editor.toolOptions.shape.fill} label="Fill"
        onchange={(v) => editor.updateToolOption('shape', 'fill', v)} />
    </div>
    <div class="opt-group">
      <ColorPicker value={editor.toolOptions.shape.stroke} label="Stroke"
        onchange={(v) => editor.updateToolOption('shape', 'stroke', v)} />
    </div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-shape-stroke-width">Stroke W</label>
      <input id="tool-shape-stroke-width" type="number" min="0" max="100" value={editor.toolOptions.shape.strokeWidth}
        oninput={(e) => editor.updateToolOption('shape', 'strokeWidth', parseInt((e.target as HTMLInputElement).value) || 0)}
        class="opt-input num" />
    </div>

  {:else if editor.activeTool === 'crop'}
    <div class="opt-group">
      <button class={['opt-toggle', { active: editor.toolOptions.crop.lockAspect }]}
        onclick={() => editor.updateToolOption('crop', 'lockAspect', !editor.toolOptions.crop.lockAspect)}
        title="Lock aspect ratio">
        {#if editor.toolOptions.crop.lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
        <span>Lock</span>
      </button>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <select class="opt-select"
        onchange={(e) => {
          const v = (e.target as HTMLSelectElement).value;
          if (v === 'free') { editor.updateToolOption('crop', 'aspectW', 0); editor.updateToolOption('crop', 'aspectH', 0); }
          else { const [w,h] = v.split(':').map(Number); editor.updateToolOption('crop', 'aspectW', w); editor.updateToolOption('crop', 'aspectH', h); }
        }}>
        <option value="free">Free</option>
        <option value="1:1">1:1</option>
        <option value="4:3">4:3</option>
        <option value="16:9">16:9</option>
        <option value="3:2">3:2</option>
        <option value="9:16">9:16</option>
      </select>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-crop-aspect-w">W</label>
      <input id="tool-crop-aspect-w" type="number" min="1" value={editor.toolOptions.crop.aspectW || ''}
        oninput={(e) => editor.updateToolOption('crop', 'aspectW', parseInt((e.target as HTMLInputElement).value) || 0)}
        class="opt-input num" placeholder="Auto" />
    </div>
    <div class="opt-group row">
      <label class="opt-label" for="tool-crop-aspect-h">H</label>
      <input id="tool-crop-aspect-h" type="number" min="1" value={editor.toolOptions.crop.aspectH || ''}
        oninput={(e) => editor.updateToolOption('crop', 'aspectH', parseInt((e.target as HTMLInputElement).value) || 0)}
        class="opt-input num" placeholder="Auto" />
    </div>

  {:else if editor.activeTool === 'move'}
    <div class="opt-group">
      <button class={['opt-toggle', { active: editor.autoSelect }]}
        onclick={() => editor.autoSelect = !editor.autoSelect}>
        Auto-Select
      </button>
    </div>
    <div class="opt-group">
      <button class={['opt-toggle', { active: editor.showTransformControls }]}
        onclick={() => editor.showTransformControls = !editor.showTransformControls}>
        Transform Controls
      </button>
    </div>

  {:else if editor.activeTool === 'marquee'}
    <div class="opt-group">
      <select class="opt-select" value={editor.toolOptions.marquee.style}
        onchange={(e) => editor.updateToolOption('marquee', 'style', (e.target as HTMLSelectElement).value)}>
        <option value="rectangle">Rectangle</option>
        <option value="ellipse">Ellipse</option>
      </select>
    </div>

  {:else if editor.activeTool === 'eyedropper'}
    <div class="opt-group">
      <span class="opt-info">Click on canvas to pick a color</span>
    </div>
    <div class="opt-sep"></div>
    <div class="opt-group">
      <ColorPicker value={editor.fgColor} label="Picked"
        onchange={(v) => editor.fgColor = v} />
    </div>

  {:else if editor.activeTool === 'hand'}
    <div class="opt-group">
      <span class="opt-info">Click and drag to pan the canvas. Hold Space to temporarily use hand tool.</span>
    </div>

  {:else if editor.activeTool === 'zoom'}
    <div class="opt-group">
      <span class="opt-info">Click to zoom in. Hold Alt + Click to zoom out. Scroll to zoom.</span>
    </div>

  {:else}
    <div class="opt-group">
      <span class="opt-info">Select a tool to see its options</span>
    </div>
  {/if}
</div>

<style>
  .tool-options-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border);
    min-height: 32px;
    flex-shrink: 0;
    overflow-x: auto;
  }
  .opt-group {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .opt-group.row { gap: 4px; }
  .opt-sep {
    width: 1px;
    height: 18px;
    background: var(--border);
    flex-shrink: 0;
  }
  .opt-label {
    font-size: 11px;
    color: var(--text-muted);
    white-space: nowrap;
  }
  .opt-val {
    font-size: 11px;
    color: var(--text-secondary);
    min-width: 36px;
    text-align: right;
  }
  .opt-select {
    height: 24px;
    font-size: 11px;
    padding: 0 6px;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    outline: none;
    cursor: pointer;
  }
  .opt-select:focus { border-color: var(--accent); }
  .opt-select.font-select { min-width: 140px; }
  .opt-select.wide { min-width: 70px; }
  .opt-input.num {
    width: 50px;
    height: 24px;
    font-size: 11px;
    padding: 0 4px;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    outline: none;
    text-align: center;
  }
  .opt-input.num:focus { border-color: var(--accent); }
  .opt-slider { width: 80px; }
  .opt-toggle {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    font-size: 11px;
    color: var(--text-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    cursor: pointer;
    white-space: nowrap;
  }
  .opt-toggle:hover { border-color: var(--border-light); color: var(--text-primary); }
  .opt-toggle.active { background: var(--accent-dim); border-color: var(--accent); color: var(--accent); }
  .opt-btn {
    padding: 3px 8px;
    font-size: 11px;
    color: var(--text-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    cursor: pointer;
    white-space: nowrap;
  }
  .opt-btn:hover { border-color: var(--accent); color: var(--text-primary); }
  .opt-info {
    font-size: 11px;
    color: var(--text-muted);
    white-space: nowrap;
  }
  .hidden { display: none; }
</style>
