<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { X, Eye, FolderPlus, Plus } from '@lucide/svelte';
  import LayerItem from '../editor/LayerItem.svelte';
  import type { SidebarTab } from '../../types/editor';

  const tabs: SidebarTab[] = ['Layers', 'Channels', 'Paths'];

  const channelRows = [
    { id: 'rgb', name: 'RGB', color: '#888888' },
    { id: 'red', name: 'Red', color: '#ef4444' },
    { id: 'green', name: 'Green', color: '#22c55e' },
    { id: 'blue', name: 'Blue', color: '#3b82f6' },
  ];

  const allChannels = $derived(ui.channels.red && ui.channels.green && ui.channels.blue);
  const channelVisible = (id: string) => id === 'rgb' ? allChannels : ui.channels[id as 'red' | 'green' | 'blue'];

  function toggleChannel(id: string) {
    const visible = !channelVisible(id);
    ui.channels = id === 'rgb' ? { red: visible, green: visible, blue: visible } : { ...ui.channels, [id]: visible };
  }

  function percent(e: Event, fallback: number): number {
    const value = parseInt((e.target as HTMLInputElement).value);
    return Number.isNaN(value) ? fallback : value;
  }
</script>

{#if ui.layersOpen}
  <div class="panel layers-panel">
    <div class="panel-header">
      <div class="header-tabs">
        {#each tabs as tab}
          <button class={['header-tab', { active: ui.activeSidebarTab === tab }]} onclick={() => { ui.activeSidebarTab = tab; }}>
            {tab}
          </button>
        {/each}
      </div>
      <button onclick={() => ui.toggleLayers()}><X size={14} /></button>
    </div>

    {#if ui.activeSidebarTab === 'Layers'}
      <div class="layers-toolbar">
        <div class="blend-row">
          <select class="blend-select" bind:value={editor.contextBlendMode}>
            <option>Normal</option><option>Multiply</option><option>Screen</option>
            <option>Overlay</option><option>Darken</option><option>Lighten</option>
            <option>Color Dodge</option><option>Color Burn</option><option>Hard Light</option>
            <option>Soft Light</option><option>Difference</option><option>Exclusion</option>
            <option>Hue</option><option>Saturation</option><option>Color</option>
            <option>Luminosity</option>
          </select>
          <div class="opacity-group">
            <span class="label-sm">Opacity:</span>
            <input class="value-input" type="number" min="0" max="100" aria-label="Layer opacity in percent" value={editor.contextOpacity}
              onchange={(e) => editor.contextOpacity = percent(e, editor.contextOpacity)} /><span class="value-sm">%</span>
          </div>
        </div>
        <div class="fill-row">
          <span class="label-sm">Fill:</span>
          <input class="value-input" type="number" min="0" max="100" aria-label="Layer fill in percent" value={editor.contextFill}
            onchange={(e) => editor.contextFill = percent(e, editor.contextFill)} /><span class="value-sm">%</span>
        </div>
      </div>

      <div class="layers-list">
        {#each editor.layerRows as { layer, depth } (layer.id)}
          <LayerItem {layer} {depth} />
        {/each}
      </div>

      <div class="layers-actions">
        <button class="layer-act" title="Group Layers (Ctrl+G)" onclick={() => editor.groupLayers()}><FolderPlus size={14} /></button>
        <button class="layer-act" title="Duplicate Layer" onclick={() => editor.duplicateLayer(editor.activeLayerId)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </button>
        <button class="layer-act" title="Add Layer" onclick={() => editor.addLayer()}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        </button>
        <button class="layer-act danger" title="Delete Layer" onclick={() => editor.deleteLayer(editor.activeLayerId)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>

    {:else if ui.activeSidebarTab === 'Channels'}
      <div class="channels-list">
        {#each channelRows as ch}
          <div class="channel-row">
            <button class="channel-eye" onclick={() => toggleChannel(ch.id)} title={channelVisible(ch.id) ? 'Hide' : 'Show'}>
              <span class={['eye-wrap', { dimmed: !channelVisible(ch.id) }]}>
                <Eye size={12} />
              </span>
            </button>
            <div class="channel-thumb" style="background: {ch.color}; opacity: {channelVisible(ch.id) ? 1 : 0.3};"></div>
            <span class="channel-name">{ch.name}</span>
          </div>
        {/each}
      </div>

    {:else if ui.activeSidebarTab === 'Paths'}
      {#if editor.paths.length > 0}
        <div class="channels-list">
          {#each editor.paths as path (path.id)}
            <div class="channel-row">
              <button class="path-load" title="Load as selection" onclick={() => editor.loadPath(path.id)}>{path.name}</button>
              <button class="channel-eye" title="Delete Path" onclick={() => editor.deletePath(path.id)}><X size={12} /></button>
            </div>
          {/each}
          <button class="paths-create-btn in-list" onclick={() => editor.savePath()}><Plus size={12} />Create Path</button>
        </div>
      {:else}
      <div class="paths-placeholder">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M3 17c3-3 5-8 9-8s4 5 9 5"/></svg>
        <span class="paths-empty-text">No paths</span>
        <button class="paths-create-btn" title="Saves the current selection" onclick={() => editor.savePath()}>
          <Plus size={12} />
          Create Path
        </button>
      </div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .layers-panel { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .panel-header { display: flex; align-items: center; justify-content: space-between; padding: 0 8px 0 0; border-bottom: 1px solid var(--border); }
  .header-tabs { display: flex; gap: 0; }
  .header-tab { padding: 8px 12px; font-size: 12px; font-weight: 500; color: var(--text-muted); border-bottom: 2px solid transparent; transition: all 0.12s; }
  .header-tab:hover { color: var(--text-secondary); }
  .header-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
  .panel-header > button { color: var(--text-muted); padding: 2px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); }
  .panel-header > button:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .layers-toolbar { padding: 6px 8px; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 4px; }
  .blend-row { display: flex; align-items: center; gap: 8px; }
  .blend-select { height: 22px; font-size: 11px; padding: 0 4px; flex: 1; }
  .opacity-group { display: flex; align-items: center; gap: 4px; }
  .label-sm { font-size: 10px; color: var(--text-muted); }
  .value-sm { font-size: 10px; color: var(--text-secondary); }
  .value-input { width: 26px; padding: 0; font-size: 10px; font-family: inherit; color: var(--text-secondary); background: none; border: none; outline: none; text-align: right; appearance: textfield; -moz-appearance: textfield; }
  .value-input::-webkit-inner-spin-button { display: none; }
  .value-input:hover, .value-input:focus { color: var(--text-primary); background: var(--bg-elevated); border-radius: 2px; }
  .fill-row { display: flex; align-items: center; gap: 6px; }
  .layers-list { flex: 1; overflow-y: auto; min-height: 0; }
  .layers-actions { display: flex; gap: 4px; padding: 6px 8px; border-top: 1px solid var(--border); justify-content: center; }
  .layer-act { display: flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); color: var(--text-muted); transition: all 0.12s; }
  .layer-act:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .layer-act.danger:hover { color: var(--danger); }

  .channels-list { flex: 1; overflow-y: auto; padding: 4px 0; }
  .channel-row { display: flex; align-items: center; gap: 8px; padding: 4px 8px; }
  .channel-row:hover { background: var(--bg-elevated); }
  .channel-eye { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; color: var(--text-muted); flex-shrink: 0; border-radius: 2px; padding: 0; background: none; border: none; cursor: pointer; }
  .channel-eye:hover { color: var(--text-primary); background: var(--bg-secondary); }
  .channel-thumb { width: 24px; height: 24px; border-radius: 3px; flex-shrink: 0; }
  .channel-name { font-size: 11px; color: var(--text-secondary); }
  .eye-wrap { display: flex; color: var(--text-muted); }
  .eye-wrap.dimmed { opacity: 0.3; }

  .path-load { flex: 1; text-align: left; font-size: 11px; color: var(--text-secondary); padding: 4px 0; }
  .paths-create-btn.in-list { margin: 8px; }
  .paths-placeholder { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 20px; }
  .paths-empty-text { font-size: 12px; color: var(--text-muted); }
  .paths-create-btn { display: flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 12px; font-weight: 500; }
  .paths-create-btn:hover { background: var(--accent-strong); }
</style>
