<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { editor } from '../../stores/editor.svelte';
  import { IMAGE_TYPES, pickFile, readImage } from '../../services/fileService';
  import type { Asset } from '../../types/editor';
  import AssetThumbnail from '../editor/AssetThumbnail.svelte';
  import { Plus, X } from '@lucide/svelte';

  let assets = $state.raw<Asset[]>([]);
  const visibleAssets = $derived(ui.activeAssetTab === 'Favorites' ? assets.filter(a => a.favorite) : assets);

  async function addImage() {
    const file = await pickFile(IMAGE_TYPES);
    if (!file) return;
    try {
      const img = await readImage(file);
      assets = [...assets, { id: `asset-${Date.now()}`, ...img, favorite: ui.activeAssetTab === 'Favorites' }];
    } catch (err) {
      console.error(err);
      ui.notify(`Could not read "${file.name}".`, 'error');
    }
  }

  function toggleFavorite(id: string) {
    assets = assets.map(a => (a.id === id ? { ...a, favorite: !a.favorite } : a));
  }
</script>

{#if ui.bottomBarOpen}
  <div class="bottom-bar">
    <div class="bottom-tabs">
      <button class={['tab-btn', { active: ui.activeAssetTab === 'Project' }]} onclick={() => { ui.activeAssetTab = 'Project'; }}>Project</button>
      <button class={['tab-btn', { active: ui.activeAssetTab === 'Favorites' }]} onclick={() => { ui.activeAssetTab = 'Favorites'; }}>Favorites</button>
      <button class="close-btn" onclick={() => ui.toggleBottomBar()} title="Close Bottom Bar">
        <X size={14} />
      </button>
    </div>

    <div class="assets-strip">
      {#each visibleAssets as asset (asset.id)}
        <AssetThumbnail {asset} onadd={() => editor.addImageLayer(asset.canvas, asset.name)} onfavorite={() => toggleFavorite(asset.id)} />
      {/each}
      <button class="add-asset" onclick={addImage}>
        <Plus size={24} />
        <span>Add Image</span>
      </button>
    </div>
  </div>
{/if}

<style>
  .bottom-bar { background: var(--bg-panel); border-top: 1px solid var(--border); flex-shrink: 0; display: flex; flex-direction: column; height: var(--bottombar-height); }
  .bottom-tabs { display: flex; gap: 0; padding: 0 12px; border-bottom: 1px solid var(--border); align-items: center; }
  .tab-btn { padding: 6px 14px; font-size: 11px; font-weight: 500; color: var(--text-muted); border-bottom: 2px solid transparent; transition: all 0.12s; }
  .tab-btn:hover { color: var(--text-secondary); }
  .tab-btn.active { color: var(--accent); border-bottom-color: var(--accent); }
  .close-btn { margin-left: auto; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: var(--radius-sm); color: var(--text-muted); transition: all 0.12s; }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .assets-strip { display: flex; gap: 8px; padding: 8px 12px; overflow-x: auto; flex: 1; }
  .add-asset { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 80px; height: 64px; border: 1px dashed var(--border-light); border-radius: var(--radius-md); color: var(--text-muted); font-size: 10px; transition: all 0.15s; }
  .add-asset:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-dim); }
</style>
