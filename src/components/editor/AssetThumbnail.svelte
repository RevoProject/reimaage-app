<script lang="ts">
  import type { Asset } from '../../types/editor';

  let { asset }: { asset: Asset } = $props();

  const colors = ['#2D4A3E', '#3A5A4A', '#4A6A5A', '#5A7A6A', '#3A4A5A'];
  const bgColor = $derived(colors[Math.floor(asset.name.length % colors.length)]);
</script>

<div class="asset-thumb">
  <div class="thumb-image" style="background: linear-gradient(135deg, {bgColor}, {bgColor}dd)">
    <div class="thumb-overlay">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5" opacity="0.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
    </div>
  </div>
  <span class="thumb-name">{asset.name}</span>
</div>

<style>
  .asset-thumb {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
    cursor: pointer;
  }
  .thumb-image {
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
  .thumb-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.15);
  }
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
