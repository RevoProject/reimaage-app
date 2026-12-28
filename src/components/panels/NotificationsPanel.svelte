<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { X, Info, CheckCircle, AlertCircle } from '@lucide/svelte';

  const iconMap: Record<string, any> = { info: Info, success: CheckCircle, error: AlertCircle };
</script>

{#if ui.toasts.length > 0}
  <div class="notif-panel" role="status" aria-live="polite">
    {#each ui.toasts as n (n.id)}
      {const Icon = $derived(iconMap[n.type])}
      <div class={['notif-item', { error: n.type === 'error', success: n.type === 'success' }]}>
        {#if Icon}
          <span class="notif-icon"><Icon size={14} /></span>
        {/if}
        <span class="notif-msg">{n.message}</span>
        <button class="notif-dismiss" aria-label="Dismiss" onclick={() => ui.dismissNotification(n.id)}>
          <X size={12} />
        </button>
      </div>
    {/each}
  </div>
{/if}

<style>
  .notif-panel {
    position: fixed;
    top: var(--topbar-height);
    right: 12px;
    width: 300px;
    max-width: calc(100vw - 24px);
    max-height: 300px;
    overflow-y: auto;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-lg);
    z-index: 1100;
    padding: 4px 0;
  }
  .notif-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    font-size: 12px;
    color: var(--text-secondary);
  }
  .notif-item:hover { background: var(--bg-elevated); }
  .notif-icon { display: flex; flex-shrink: 0; color: var(--accent); }
  .notif-item.error .notif-icon { color: var(--danger); }
  .notif-item.success .notif-icon { color: #22c55e; }
  .notif-msg { flex: 1; }
  .notif-dismiss {
    display: flex;
    padding: 2px;
    color: var(--text-muted);
    border-radius: var(--radius-sm);
    flex-shrink: 0;
  }
  .notif-dismiss:hover { color: var(--text-primary); background: var(--bg-hover); }
</style>
