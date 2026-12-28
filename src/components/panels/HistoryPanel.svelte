<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { History } from '@lucide/svelte';
</script>

<div class="history-panel">
  <div class="panel-header">
    <span class="panel-icon"><History size={14} /></span>
    <span class="panel-title">History</span>
    <span class="hist-count">{editor.historyIndex}/{editor.historyTotal}</span>
  </div>
  <div class="history-list">
    {#if editor.historyLabels.length === 0}
      <div class="history-empty">No history yet</div>
    {:else}
      {#each ['Original', ...editor.historyLabels] as label, i}
        <button
          class={['history-entry', { current: i === editor.historyIndex, undone: i > editor.historyIndex }]}
          onclick={() => editor.jumpToHistory(i)}
        >
          <span class="hist-label">{label}</span>
        </button>
      {/each}
    {/if}
  </div>
</div>

<style>
  .history-panel { border-bottom: 1px solid var(--border); }
  .panel-header { display: flex; align-items: center; gap: 6px; padding: 8px 10px; font-size: 12px; font-weight: 600; color: var(--text-secondary); border-bottom: 1px solid var(--border); }
  .panel-icon { display: flex; color: var(--text-muted); }
  .panel-title { flex: 1; }
  .hist-count { font-size: 10px; color: var(--text-muted); font-weight: 400; }
  .history-list { max-height: 200px; overflow-y: auto; }
  .history-entry { display: block; width: 100%; text-align: left; padding: 4px 10px; font-size: 11px; color: var(--text-secondary); border-left: 2px solid transparent; border-right: none; border-top: none; border-bottom: none; background: none; cursor: pointer; }
  .history-entry:hover { background: var(--bg-elevated); color: var(--text-primary); }
  .history-entry.current { background: var(--accent-dim); border-left-color: var(--accent); color: var(--accent); }
  .history-entry.undone { opacity: 0.5; }
  .history-empty { padding: 12px 10px; font-size: 11px; color: var(--text-muted); text-align: center; }
</style>
