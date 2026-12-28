<script lang="ts">
  let { x = 0, y = 0, items = [], onclose = () => {}, onaction = (_action: string) => {} }: {
    x: number;
    y: number;
    items: Array<{ label: string; action: string; icon?: any; shortcut?: string; disabled?: boolean; danger?: boolean; type?: 'separator' }>;
    onclose: () => void;
    onaction: (action: string) => void;
  } = $props();

  let menuEl: HTMLDivElement | undefined = $state();

  // Keep the whole menu inside the window.
  let left = $derived(menuEl ? Math.max(4, Math.min(x, window.innerWidth - menuEl.offsetWidth - 4)) : x);
  let top = $derived(menuEl ? Math.max(4, Math.min(y, window.innerHeight - menuEl.offsetHeight - 4)) : y);

  $effect(() => {
    function handleClick(e: MouseEvent) {
      if (menuEl && !menuEl.contains(e.target as Node)) onclose();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onclose();
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  });
</script>

<div class="ctx-menu" style="left:{left}px;top:{top}px" bind:this={menuEl} role="menu">
  {#each items as item}
    {#if item.type === 'separator'}
      <div class="ctx-sep"></div>
    {:else}
      <button
        class={['ctx-item', { disabled: item.disabled, danger: item.danger }]}
        role="menuitem"
        onclick={() => { if (!item.disabled) { onaction(item.action); onclose(); } }}
      >
        <span class="ctx-label">{item.label}</span>
        <span class="ctx-right">
          {#if item.shortcut}
            <span class="ctx-shortcut">{item.shortcut}</span>
          {/if}
        </span>
      </button>
    {/if}
  {/each}
</div>

<style>
  .ctx-menu {
    position: fixed;
    min-width: 180px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-lg);
    padding: 4px 0;
    z-index: 9999;
  }
  .ctx-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 5px 12px;
    font-size: 12px;
    color: var(--text-secondary);
    text-align: left;
  }
  .ctx-item:hover { background: var(--bg-elevated); color: var(--text-primary); }
  .ctx-item.disabled { color: var(--text-muted); pointer-events: none; }
  .ctx-item.danger { color: var(--danger); }
  .ctx-item.danger:hover { background: rgba(239,68,68,0.1); }
  .ctx-label { flex: 1; }
  .ctx-right { display: flex; align-items: center; gap: 8px; }
  .ctx-shortcut { font-size: 11px; color: var(--text-muted); }
  .ctx-sep { height: 1px; background: var(--border); margin: 4px 0; }
</style>
