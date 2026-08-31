<script lang="ts">
  import { X } from 'lucide-svelte';

  let { value = '#ffffff', onchange = (_v: string) => {}, label = '' } = $props<{
    value: string;
    onchange?: (v: string) => void;
    label?: string;
  }>();

  let open = $state(false);
  let hexInput = $state(value ?? '#ffffff');
  let triggerEl: HTMLButtonElement | undefined = $state();
  let popupPos = $state({ top: 0, left: 0 });

  const presetColors = [
    '#ffffff', '#000000', '#ef4444', '#f97316', '#eab308',
    '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#6b7280',
    '#fca5a5', '#fdba74', '#fde047', '#86efac', '#93c5fd',
    '#c4b5fd', '#f9a8d4', '#d1d5db', '#1e293b', '#7c5ceb',
  ];

  $effect(() => {
    hexInput = value;
  });

  function toggleOpen() {
    if (!open && triggerEl) {
      const rect = triggerEl.getBoundingClientRect();
      const pw = 210;
      const ph = 280;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 4;

      let top = rect.bottom + gap;
      let left = rect.left;

      if (top + ph > vh) {
        top = rect.top - ph - gap;
        if (top < 0) top = Math.max(0, rect.top - ph - gap);
      }

      if (left + pw > vw) {
        left = vw - pw - 8;
      }

      if (left < 0) {
        left = 8;
      }

      top = Math.max(0, Math.min(top, vh - ph - 8));

      popupPos = { top, left };
    }
    open = !open;
  }

  function selectColor(c: string) {
    value = c;
    hexInput = c;
    onchange(c);
  }

  function onHexInput(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    hexInput = v;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      value = v;
      onchange(v);
    }
  }

  function onNativeChange(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    value = v;
    hexInput = v;
    onchange(v);
  }
</script>

<div class="color-picker-wrap">
  {#if label}
    <span class="cp-label">{label}</span>
  {/if}
  <button class="cp-trigger" bind:this={triggerEl} onclick={toggleOpen} title={value}>
    <span class="cp-swatch" style="background:{value}"></span>
  </button>
</div>

{#if open}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="cp-overlay" onclick={() => open = false} onkeydown={() => {}} role="presentation"></div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="cp-popup" style="top:{popupPos.top}px;left:{popupPos.left}px"
    onkeydown={(e) => { if (e.key === 'Escape') open = false; }}>
    <div class="cp-header">
      <span>Color</span>
      <button class="cp-close" onclick={() => open = false}><X size={12} /></button>
    </div>
    <div class="cp-native-wrap">
      <input type="color" value={value} oninput={onNativeChange} class="cp-native" />
    </div>
    <div class="cp-presets">
      {#each presetColors as c}
        <button class="cp-preset" class:active={value === c} style="background:{c}" onclick={() => selectColor(c)} title={c}></button>
      {/each}
    </div>
    <div class="cp-hex-row">
      <span class="cp-hash">#</span>
      <input class="cp-hex" type="text" maxlength="7" value={hexInput.replace('#', '')} oninput={(e) => {
        const v = '#' + (e.target as HTMLInputElement).value;
        hexInput = v;
        if (/^#[0-9a-fA-F]{6}$/.test(v)) { value = v; onchange(v); }
      }} />
    </div>
  </div>
{/if}

<style>
  .color-picker-wrap { position: relative; display: inline-flex; align-items: center; gap: 6px; }
  .cp-label { font-size: 11px; color: var(--text-secondary); font-weight: 500; }
  .cp-trigger { width: 30px; height: 30px; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 3px; cursor: pointer; background: var(--bg-elevated); flex-shrink: 0; }
  .cp-trigger:hover { border-color: var(--border-light); }
  .cp-swatch { display: block; width: 100%; height: 100%; border-radius: 2px; border: 1px solid rgba(0,0,0,0.2); }
  .cp-overlay { position: fixed; inset: 0; z-index: 99998; }
  .cp-popup { position: fixed; z-index: 99999; background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); width: 210px; padding: 8px; }
  .cp-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 11px; font-weight: 600; color: var(--text-secondary); }
  .cp-close { color: var(--text-muted); display: flex; padding: 2px; border-radius: 3px; }
  .cp-close:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .cp-native-wrap { display: flex; justify-content: center; margin-bottom: 8px; }
  .cp-native { width: 100%; height: 32px; border: none; padding: 0; cursor: pointer; background: none; border-radius: var(--radius-sm); }
  .cp-native::-webkit-color-swatch-wrapper { padding: 0; }
  .cp-native::-webkit-color-swatch { border: 1px solid var(--border); border-radius: var(--radius-sm); }
  .cp-presets { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-bottom: 8px; }
  .cp-preset { width: 100%; aspect-ratio: 1; border-radius: 3px; border: 2px solid transparent; cursor: pointer; padding: 0; }
  .cp-preset:hover { border-color: var(--text-muted); }
  .cp-preset.active { border-color: var(--accent); }
  .cp-hex-row { display: flex; align-items: center; gap: 4px; }
  .cp-hash { font-size: 12px; color: var(--text-muted); }
  .cp-hex { flex: 1; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 4px 6px; color: var(--text-primary); font-size: 12px; font-family: monospace; outline: none; }
  .cp-hex:focus { border-color: var(--accent); }
</style>
