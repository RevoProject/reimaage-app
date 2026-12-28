<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { quickActions } from '../../data/quickActions';
  import { runAction } from '../../services/actions';
  import { Crop, Maximize2, RotateCw, BarChart3, TrendingUp, Scissors, Sun, Triangle, Volume2, X } from '@lucide/svelte';

  const icons: Record<string, any> = { Crop, Maximize2, RotateCw, BarChart3, TrendingUp, Scissors, Sun, Triangle, Volume2 };

  let showAll = $state(false);
  const actions = $derived(showAll ? quickActions : quickActions.slice(0, 5));

  function run(action: string) {
    ui.mobileQuickActionsOpen = false;
    runAction(action);
  }
</script>

{#if ui.mobileQuickActionsOpen}
  <div class="mobile-qa-sheet">
    <div class="sheet-header">
      <span class="sheet-title">Quick Actions</span>
      <button class="close-btn" onclick={() => ui.toggleMobileQuickActions()}>
        <X size={16} />
      </button>
    </div>
    <div class="sheet-content">
      <div class="action-row">
        {#each actions as action (action.id)}
          {const Icon = $derived(icons[action.icon])}
          <button class="action-item" onclick={() => run(action.action)}>
            <div class="action-icon">
              <Icon size={18} strokeWidth={1.5} />
            </div>
            <span>{action.label}</span>
          </button>
        {/each}
      </div>
      <button class="view-all" onclick={() => showAll = !showAll}>
        {showAll ? 'Show less' : 'View all'}
      </button>
    </div>
  </div>
{/if}

<style>
  .mobile-qa-sheet {
    position: fixed;
    bottom: 60px;
    left: 0;
    right: 0;
    background: var(--bg-panel);
    border-top: 1px solid var(--border);
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
    z-index: 100;
    padding-bottom: env(safe-area-inset-bottom, 0);
  }
  .sheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
  }
  .sheet-title {
    font-size: 14px;
    font-weight: 600;
  }
  .close-btn {
    color: var(--text-muted);
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .sheet-content {
    padding: 12px 16px;
  }
  .action-row {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    padding-bottom: 8px;
  }
  .action-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 56px;
    color: var(--text-secondary);
    padding: 8px;
    border-radius: var(--radius-md);
    transition: all 0.12s;
  }
  .action-item:hover, .action-item:active {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }
  .action-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-secondary);
    border-radius: var(--radius-lg);
  }
  .action-item span {
    font-size: 10px;
  }
  .view-all {
    width: 100%;
    padding: 8px;
    color: var(--accent);
    font-size: 13px;
    font-weight: 500;
    text-align: center;
    border-radius: var(--radius-md);
    margin-top: 4px;
  }
  .view-all:hover {
    background: var(--accent-dim);
  }
</style>
