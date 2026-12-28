<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import HistogramPanel from '../panels/HistogramPanel.svelte';
  import AdjustmentsPanel from '../panels/AdjustmentsPanel.svelte';
  import LayersPanel from '../panels/LayersPanel.svelte';
  import HistoryPanel from '../panels/HistoryPanel.svelte';
  import { PanelRightClose } from '@lucide/svelte';
</script>

{#if ui.rightSidebarOpen}
  <aside class="right-sidebar">
    <div class="sidebar-actions">
      <button class="icon-btn" onclick={() => ui.toggleRightSidebar()} title="Close sidebar">
        <PanelRightClose size={14} />
      </button>
    </div>

    {#if ui.histogramOpen}
      <HistogramPanel />
    {/if}

    {#if ui.adjustmentsOpen}
      <AdjustmentsPanel />
    {/if}

    {#if ui.layersOpen}
      <LayersPanel />
    {/if}

    {#if ui.historyOpen}
      <HistoryPanel />
    {/if}
  </aside>
{/if}

<style>
  .right-sidebar {
    width: var(--right-panel-width);
    background: var(--bg-panel);
    border-left: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    overflow-y: auto;
    overflow-x: hidden;
  }
  .sidebar-actions {
    display: flex;
    justify-content: flex-end;
    padding: 4px 8px;
    border-bottom: 1px solid var(--border);
  }
  .icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: var(--radius-sm);
    color: var(--text-muted);
    transition: all 0.12s;
  }
  .icon-btn:hover {
    color: var(--text-primary);
    background: var(--bg-elevated);
  }
</style>
