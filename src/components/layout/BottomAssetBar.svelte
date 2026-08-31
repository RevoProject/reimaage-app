<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { openImageFile } from '../../services/fileService';
  import AssetThumbnail from '../editor/AssetThumbnail.svelte';
  import { Plus, X } from 'lucide-svelte';

  let assets = $state<Array<{ id: string; name: string; thumbnail: string; width: number; height: number }>>([]);

  async function addImage() {
    const img = await openImageFile();
    if (img) {
      assets = [...assets, {
        id: `asset-${Date.now()}`,
        name: img.name,
        thumbnail: img.canvas.toDataURL('image/png'),
        width: img.width,
        height: img.height,
      }];
    }
  }
</script>

{#if ui.bottomBarOpen}
  <div class="bottom-bar">
    <div class="bottom-tabs">
      <button class="tab-btn" class:active={ui.activeAssetTab === 'Project'} onclick={() => { ui.activeAssetTab = 'Project'; }}>Project</button>
      <button class="tab-btn" class:active={ui.activeAssetTab === 'Favorites'} onclick={() => { ui.activeAssetTab = 'Favorites'; }}>Favorites</button>
      <button class="close-btn" onclick={() => ui.toggleBottomBar()} title="Close Bottom Bar">
        <X size={14} />
      </button>
    </div>

    <div class="assets-strip">
      {#each assets as asset (asset.id)}
        <AssetThumbnail {asset} />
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
