<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { editor } from '../../stores/editor.svelte';
  import { quickActions } from '../../data/quickActions';
  import {
    Crop, Maximize2, RotateCw, BarChart3, TrendingUp,
    Scissors, Sun, Triangle, Volume2, X
  } from 'lucide-svelte';

  const iconMap: Record<string, any> = {
    Crop, Maximize2, RotateCw, BarChart3, TrendingUp,
    Scissors, Sun, Triangle, Volume2,
  };

  function handleAction(id: string) {
    ui.selectQuickAction(id);
    switch (id) {
      case 'crop': editor.setActiveTool('crop'); break;
      case 'flip-h': editor.flipCanvas(true); break;
      case 'flip-v': editor.flipCanvas(false); break;
      case 'resize': modals.imageSizeOpen = true; break;
      case 'rotate': editor.rotateCanvas(90); break;
      case 'remove-bg': break;
      default: break;
    }
  }
</script>

{#if ui.quickActionsOpen}
  <div class="panel">
    <div class="panel-header">
      <span>Quick Actions</span>
      <button onclick={() => ui.toggleQuickActions()}>
        <X size={14} />
      </button>
    </div>
    <div class="actions-grid">
      {#each quickActions as action}
        {@const Icon = iconMap[action.icon]}
        <button
          class="action-card"
          class:active={ui.activeQuickAction === action.id}
          onclick={() => handleAction(action.id)}
          title={action.label}
        >
          <div class="action-icon">
            {#if Icon}
              <Icon size={20} strokeWidth={1.5} />
            {/if}
          </div>
          <span class="action-label">{action.label}</span>
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .panel { border-bottom: 1px solid var(--border); }
  .panel-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; font-size: 12px; font-weight: 600; color: var(--text-primary); border-bottom: 1px solid var(--border); }
  .panel-header button { color: var(--text-muted); padding: 2px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); }
  .panel-header button:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .actions-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 8px 10px; }
  .action-card { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 4px; border-radius: var(--radius-md); color: var(--text-secondary); transition: all 0.12s; border: 1px solid transparent; }
  .action-card:hover { background: var(--bg-elevated); color: var(--text-primary); }
  .action-card.active { background: var(--accent-dim); color: var(--accent); border-color: var(--accent); }
  .action-icon { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; background: var(--bg-secondary); border-radius: var(--radius-md); }
  .action-card.active .action-icon { background: var(--accent-dim); }
  .action-label { font-size: 10px; text-align: center; line-height: 1.2; }
</style>
