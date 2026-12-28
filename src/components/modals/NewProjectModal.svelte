<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X, Link, Unlink } from '@lucide/svelte';
  import { confirmDiscard } from '../../services/actions';
  import { isValidSize } from '../../services/imageUtils';
  import ColorPicker from '../editor/ColorPicker.svelte';

  let name = $state('New Project');
  let width = $state(1280);
  let height = $state(720);
  let background = $state<'#ffffff' | 'transparent' | 'custom'>('#ffffff');
  let customColor = $state('#000000');
  let lockAspect = $state(true);
  let aspectRatio = $state(1280 / 720);
  let dpi = $state(72);
  let fileFormat = $state<'psd' | 'reevimg'>('psd');
  let activeCategory = $state('Screen');
  let units = $state<'px' | 'in' | 'mm'>('px');

  // Width and height are always kept in pixels; units only change how they are entered.
  const pixelsPerUnit = $derived(units === 'px' ? 1 : units === 'in' ? dpi : dpi / 25.4);
  const inUnits = (px: number) => Math.round((px / pixelsPerUnit) * 100) / 100;
  const toPixels = (e: Event) => Math.round((parseFloat((e.target as HTMLInputElement).value) || 0) * pixelsPerUnit);
  const color = $derived(background === 'custom' ? customColor : background);

  function setDpi(value: number) {
    if (!(value >= 1)) return;
    // A size given in inches or millimeters stays the same on paper.
    if (units !== 'px') { width = Math.round((width * value) / dpi); height = Math.round((height * value) / dpi); }
    dpi = value;
  }

  interface Preset {
    label: string;
    sub: string;
    w: number;
    h: number;
  }

  const categories = ['Social', 'Print', 'Photo', 'Screen', 'Mobile', 'Ads', 'Custom'];

  const presetMap: Record<string, Preset[]> = {
    Social: [
      { label: 'FB Page Cover', sub: '1640 × 664 px', w: 1640, h: 664 },
      { label: 'FB Event Image', sub: '1920 × 1080 px', w: 1920, h: 1080 },
      { label: 'FB Group Header', sub: '1640 × 856 px', w: 1640, h: 856 },
      { label: 'Instagram', sub: '1080 × 1080 px', w: 1080, h: 1080 },
      { label: 'Insta Story', sub: '1080 × 1920 px', w: 1080, h: 1920 },
      { label: 'Insta Portrait', sub: '1080 × 1350 px', w: 1080, h: 1350 },
      { label: 'Youtube Thumbnail', sub: '1280 × 720 px', w: 1280, h: 720 },
      { label: 'Youtube Profile', sub: '800 × 800 px', w: 800, h: 800 },
      { label: 'Youtube Cover', sub: '2560 × 1440 px', w: 2560, h: 1440 },
      { label: 'Twitter Profile', sub: '400 × 400 px', w: 400, h: 400 },
      { label: 'Twitter Header', sub: '1500 × 500 px', w: 1500, h: 500 },
    ],
    Print: [
      { label: 'A4 Portrait', sub: '210 × 297 mm', w: 2480, h: 3508 },
      { label: 'A4 Landscape', sub: '297 × 210 mm', w: 3508, h: 2480 },
      { label: 'A3 Portrait', sub: '297 × 420 mm', w: 3508, h: 4961 },
      { label: 'Letter Portrait', sub: '8.5 × 11 in', w: 2550, h: 3300 },
      { label: 'Letter Landscape', sub: '11 × 8.5 in', w: 3300, h: 2550 },
    ],
    Photo: [
      { label: '4×6"', sub: '4 × 6 in', w: 1200, h: 1800 },
      { label: '5×7"', sub: '5 × 7 in', w: 1500, h: 2100 },
      { label: '8×10"', sub: '8 × 10 in', w: 2400, h: 3000 },
      { label: '16:9 HD', sub: '1920 × 1080', w: 1920, h: 1080 },
      { label: '4K UHD', sub: '3840 × 2160', w: 3840, h: 2160 },
    ],
    Screen: [
      { label: 'HD', sub: '1280 × 720 px', w: 1280, h: 720 },
      { label: 'Full HD', sub: '1920 × 1080 px', w: 1920, h: 1080 },
      { label: '2K QHD', sub: '2560 × 1440 px', w: 2560, h: 1440 },
      { label: '4K UHD', sub: '3840 × 2160 px', w: 3840, h: 2160 },
      { label: 'MacBook Air', sub: '1366 × 768 px', w: 1366, h: 768 },
      { label: 'MacBook Pro', sub: '2560 × 1600 px', w: 2560, h: 1600 },
    ],
    Mobile: [
      { label: 'iPhone 15', sub: '1179 × 2556 px', w: 1179, h: 2556 },
      { label: 'iPhone 15 Pro Max', sub: '1290 × 2796 px', w: 1290, h: 2796 },
      { label: 'Samsung S24', sub: '1080 × 2340 px', w: 1080, h: 2340 },
      { label: 'iPad', sub: '1640 × 2360 px', w: 1640, h: 2360 },
      { label: 'iPad Pro 12.9"', sub: '2048 × 2732 px', w: 2048, h: 2732 },
    ],
    Ads: [
      { label: 'Google Leaderboard', sub: '728 × 90 px', w: 728, h: 90 },
      { label: 'Google Rectangle', sub: '300 × 250 px', w: 300, h: 250 },
      { label: 'Google Skyscraper', sub: '160 × 600 px', w: 160, h: 600 },
      { label: 'Facebook Ad', sub: '1200 × 628 px', w: 1200, h: 628 },
      { label: 'Instagram Ad', sub: '1080 × 1080 px', w: 1080, h: 1080 },
    ],
    Custom: [],
  };

  let selectedPreset = $state<string | null>('HD');

  function selectPreset(p: Preset) {
    width = p.w;
    height = p.h;
    aspectRatio = p.w / p.h;
    lockAspect = true;
    selectedPreset = p.label;
  }

  function onWidthInput(e: Event) {
    const v = toPixels(e);
    width = v;
    if (lockAspect) height = Math.round(v / aspectRatio);
    selectedPreset = null;
    activeCategory = 'Custom';
  }

  function onHeightInput(e: Event) {
    const v = toPixels(e);
    height = v;
    if (lockAspect) width = Math.round(v * aspectRatio);
    selectedPreset = null;
    activeCategory = 'Custom';
  }

  async function apply() {
    if (!isValidSize(width, height) || !(await confirmDiscard())) return;
    editor.setProject(name.trim() || 'Untitled', width, height, color);
    editor.projectFormat = fileFormat;
    modals.newProjectOpen = false;
  }

  function close() { modals.newProjectOpen = false; }

  function thumbStyle(p: Preset): string {
    const maxDim = 64;
    const scale = maxDim / Math.max(p.w, p.h);
    return `width:${Math.round(p.w * scale)}px;height:${Math.round(p.h * scale)}px;`;
  }

  let customThumbStyle = $derived.by(() => {
    const maxDim = 80;
    const scale = maxDim / Math.max(width || 1, height || 1);
    return `width:${Math.max(8, Math.round(width * scale))}px;height:${Math.max(8, Math.round(height * scale))}px;background:${color === 'transparent' ? 'repeating-conic-gradient(#555 0% 25%, #333 0% 50%) 50% / 8px 8px' : color};`;
  });
</script>

{#if modals.newProjectOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal-wide" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="New Project">
      <div class="modal-header">
        <h2>New Project</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="presets-panel">
          <div class="cat-tabs">
            {#each categories as cat}
              <button class={['cat-tab', { active: activeCategory === cat }]} onclick={() => { activeCategory = cat; if (cat === 'Custom') selectedPreset = null; }}>
                {cat}
              </button>
            {/each}
          </div>
          <div class="presets-grid">
            {#if activeCategory === 'Custom'}
              <div class="custom-preview-area">
                <div class="custom-preview-label">{width} × {height} px</div>
                <div class="custom-preview-thumb">
                  <div class="custom-preview-shape" style={customThumbStyle}></div>
                </div>
                <div class="custom-preview-sub">Enter dimensions on the right panel</div>
              </div>
            {:else}
              {#each presetMap[activeCategory] || [] as p}
                <button class={['preset-card', { selected: selectedPreset === p.label }]} onclick={() => selectPreset(p)}>
                  <div class="preset-thumb">
                    <div class="preset-shape" style={thumbStyle(p)}></div>
                  </div>
                  <span class="preset-label">{p.label}</span>
                  <span class="preset-sub">{p.sub}</span>
                </button>
              {/each}
            {/if}
          </div>
        </div>

        <div class="config-panel">
          <div class="field">
            <label for="np-name">Name</label>
            <input id="np-name" type="text" bind:value={name} />
          </div>
          <div class="field">
            <label for="np-format">File format</label>
            <select id="np-format" class="sm-select" bind:value={fileFormat}>
              <option value="psd">Photoshop (.psd)</option>
              <option value="reevimg">ReImaage (.reevimg)</option>
            </select>
          </div>
          <div class="field-row">
            <div class="field">
              <label for="np-width">Width</label>
              <input id="np-width" type="number" min="0" step={units === 'px' ? 1 : 0.01} value={inUnits(width)} oninput={onWidthInput} />
            </div>
            <button class={['lock-btn', { active: lockAspect }]} onclick={() => lockAspect = !lockAspect} title="Lock aspect ratio">
              {#if lockAspect}<Link size={14} />{:else}<Unlink size={14} />{/if}
            </button>
            <div class="field">
              <label for="np-height">Height</label>
              <input id="np-height" type="number" min="0" step={units === 'px' ? 1 : 0.01} value={inUnits(height)} oninput={onHeightInput} />
            </div>
          </div>

          <div class="field-row">
            <div class="field small">
              <label for="np-dpi">DPI</label>
              <input id="np-dpi" type="number" min="1" max="1200" value={dpi} onchange={(e) => setDpi(parseInt(e.currentTarget.value))} />
            </div>
            <div class="field small">
              <!-- svelte-ignore a11y_label_has_associated_control -->
              <label>Units</label>
              <select class="sm-select" aria-label="Units" bind:value={units}><option value="px">Pixels</option><option value="in">Inches</option><option value="mm">Millimeters</option></select>
            </div>
          </div>

          <div class="field">
            <!-- svelte-ignore a11y_label_has_associated_control -->
            <label>Background</label>
            <div class="bg-row">
              <select class="sm-select" bind:value={background}>
                <option value="#ffffff">White</option>
                <option value="transparent">Transparent</option>
                <option value="custom">Custom Color</option>
              </select>
              {#if background !== 'transparent'}
                <ColorPicker value={color} onchange={(v) => { customColor = v; background = 'custom'; }} />
              {/if}
            </div>
          </div>

          <div class="field-row three-col">
            <div class="field">
              <!-- svelte-ignore a11y_label_has_associated_control -->
              <label>Mode</label>
              <select class="sm-select" aria-label="Color mode" title="Only RGB is supported">
                <option>RGB</option><option disabled>CMYK</option><option disabled>Grayscale</option>
              </select>
            </div>
            <div class="field">
              <!-- svelte-ignore a11y_label_has_associated_control -->
              <label></label>
              <select class="sm-select" aria-label="Bit depth" title="Only 8 bits per channel are supported">
                <option>8 bit</option><option disabled>16 bit</option><option disabled>32 bit</option>
              </select>
            </div>
            <div class="field">
              <!-- svelte-ignore a11y_label_has_associated_control -->
              <label>Profile</label>
              <select class="sm-select" aria-label="Color profile" title="Only sRGB is supported">
                <option>sRGB</option><option disabled>Adobe RGB</option><option disabled>Display P3</option>
              </select>
            </div>
          </div>

          <button class="create-btn" onclick={apply} disabled={!isValidSize(width, height)}>Create</button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: safe center; justify-content: center; z-index: 1000; padding: 12px; }
  .modal-wide { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: min(740px, calc(100vw - 24px)); max-height: min(85dvh, 85vh); box-shadow: var(--shadow-lg); display: flex; flex-direction: column; }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { display: flex; flex: 1; min-height: 0; overflow: hidden; }
  .presets-panel { flex: 1; display: flex; flex-direction: column; border-right: 1px solid var(--border); min-width: 0; }
  .cat-tabs { display: flex; gap: 0; padding: 0; border-bottom: 1px solid var(--border); overflow-x: auto; flex-shrink: 0; }
  .cat-tab { padding: 8px 14px; font-size: 12px; font-weight: 500; color: var(--text-muted); white-space: nowrap; border-bottom: 2px solid transparent; transition: all 0.12s; flex-shrink: 0; }
  .cat-tab:hover { color: var(--text-secondary); }
  .cat-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
  .presets-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 10px; padding: 14px; overflow-y: auto; flex: 1; }
  .preset-card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 12px 6px 10px; border-radius: var(--radius-md); border: 1px solid transparent; transition: all 0.12s; cursor: pointer; }
  .preset-card:hover { background: var(--bg-elevated); border-color: var(--border); }
  .preset-card.selected { background: var(--accent-dim); border-color: var(--accent); }
  .preset-thumb { width: 72px; height: 72px; display: flex; align-items: center; justify-content: center; }
  .preset-shape { border: 1.5px solid var(--text-muted); border-radius: 2px; transition: border-color 0.12s; }
  .preset-card.selected .preset-shape { border-color: var(--accent); }
  .preset-card:hover .preset-shape { border-color: var(--text-secondary); }
  .preset-label { font-size: 11px; font-weight: 500; color: var(--text-primary); text-align: center; line-height: 1.2; }
  .preset-sub { font-size: 10px; color: var(--text-muted); text-align: center; }
  .custom-preview-area { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 32px 16px; min-height: 200px; }
  .custom-preview-label { font-size: 14px; font-weight: 600; color: var(--text-primary); }
  .custom-preview-thumb { width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; background: var(--bg-secondary); border-radius: var(--radius-md); border: 1px solid var(--border); }
  .custom-preview-shape { border: 1.5px solid var(--accent); border-radius: 2px; box-shadow: var(--shadow-sm); }
  .custom-preview-sub { font-size: 11px; color: var(--text-muted); }
  .config-panel { width: 240px; padding: 16px; display: flex; flex-direction: column; gap: 12px; flex-shrink: 0; overflow-y: auto; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 11px; color: var(--text-secondary); font-weight: 500; }
  .field input[type="text"], .field input[type="number"] { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 6px 8px; color: var(--text-primary); font-size: 13px; outline: none; width: 100%; }
  .field input:focus { border-color: var(--accent); }
  .field-row { display: flex; align-items: flex-end; gap: 6px; }
  .field-row .field { flex: 1; }
  .field-row.three-col { gap: 4px; }
  .field-row.three-col .field { flex: 1; }
  .field.small { flex: 1; }
  .lock-btn { width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); background: var(--bg-elevated); border: 1px solid var(--border); flex-shrink: 0; margin-bottom: 1px; }
  .lock-btn.active { border-color: var(--accent); color: var(--accent); }
  .bg-row { display: flex; gap: 6px; align-items: center; }
  .bg-row .sm-select { flex: 1; }
  .sm-select { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 5px 6px; color: var(--text-primary); font-size: 12px; outline: none; width: 100%; cursor: pointer; }
  .sm-select:focus { border-color: var(--accent); }
  .create-btn { width: 100%; padding: 8px 0; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 600; margin-top: auto; flex-shrink: 0; }
  .create-btn:disabled { opacity: 0.5; }
  .create-btn:hover { background: var(--accent-strong); }

  @media (max-width: 640px) {
    .modal-body { flex-direction: column; }
    .presets-panel { border-right: none; border-bottom: 1px solid var(--border); max-height: 40vh; }
    .config-panel { width: 100%; }
    .field-row { flex-direction: column; gap: 8px; }
    .field-row .field { min-width: 100%; }
    .field-row.three-col { flex-direction: column; }
    .create-btn { min-height: 48px; font-size: 15px; }
    .field input[type="text"], .field input[type="number"], .sm-select { min-height: 44px; font-size: 16px; padding: 8px 12px; }
    .cat-tab { padding: 10px 12px; font-size: 13px; min-height: 44px; }
    .custom-preview-area { min-height: 120px; padding: 16px 8px; }
  }
  @media (max-width: 480px) {
    .presets-grid { grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 6px; padding: 8px; }
    .preset-thumb { width: 56px; height: 56px; }
  }
</style>
