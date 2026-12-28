<script lang="ts">
  import { Star } from '@lucide/svelte';
  import ContextMenu from './ContextMenu.svelte';
  import type { Asset } from '../../types/editor';

  let { asset, onadd, onfavorite, onremove }: { asset: Asset; onadd: () => void; onfavorite: () => void; onremove: () => void } = $props();

  let menu = $state<{ x: number; y: number } | null>(null);
  let thumbEl: HTMLCanvasElement | undefined = $state();

  $effect(() => {
    if (!thumbEl) return;
    const { canvas } = asset;
    const ctx = thumbEl.getContext('2d')!;
    const scale = Math.max(thumbEl.width / canvas.width, thumbEl.height / canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, thumbEl.width, thumbEl.height);
    ctx.drawImage(canvas, (thumbEl.width - canvas.width * scale) / 2, (thumbEl.height - canvas.height * scale) / 2, canvas.width * scale, canvas.height * scale);
  });
</script>

<div class="asset-thumb">
  <button
    class="thumb-image"
    onclick={onadd}
    oncontextmenu={(e) => { e.preventDefault(); menu = { x: e.clientX, y: e.clientY }; }}
    onkeydown={(e) => { if (e.key === 'Delete') { e.stopPropagation(); onremove(); } }}
    title="Add “{asset.name}” as a layer (right-click for more)"
  >
    <canvas bind:this={thumbEl} width="160" height="112"></canvas>
  </button>
  <button class={['favorite', { on: asset.favorite }]} onclick={onfavorite} title={asset.favorite ? 'Remove from Favorites' : 'Add to Favorites'}>
    <Star size={10} fill={asset.favorite ? 'currentColor' : 'none'} />
  </button>
  <span class="thumb-name">{asset.name}</span>
</div>

{#if menu}
  <ContextMenu x={menu.x} y={menu.y} onclose={() => (menu = null)} onaction={(a) => (a === 'remove' ? onremove() : a === 'favorite' ? onfavorite() : onadd())}
    items={[
      { label: 'Add as Layer', action: 'add' },
      { label: asset.favorite ? 'Remove from Favorites' : 'Add to Favorites', action: 'favorite' },
      { label: 'Remove Image', action: 'remove', shortcut: 'Del', danger: true },
    ]} />
{/if}

<style>
  .asset-thumb {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
    position: relative;
  }
  .thumb-image {
    padding: 0;
    background: var(--bg-secondary);
    width: 80px;
    height: 56px;
    border-radius: var(--radius-md);
    overflow: hidden;
    position: relative;
    border: 1px solid var(--border);
    transition: border-color 0.15s;
  }
  .asset-thumb:hover .thumb-image {
    border-color: var(--accent);
  }
  .thumb-image canvas { display: block; width: 100%; height: 100%; }
  .favorite { position: absolute; top: 2px; right: 2px; display: flex; padding: 3px; border-radius: var(--radius-sm); color: white; background: rgba(0, 0, 0, 0.5); opacity: 0; }
  .favorite.on, .asset-thumb:hover .favorite, .favorite:focus-visible { opacity: 1; }
  .thumb-name {
    font-size: 9px;
    color: var(--text-muted);
    text-align: center;
    max-width: 80px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
