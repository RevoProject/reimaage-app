<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { Check, Info, X, AlertCircle } from 'lucide-svelte';

  let timers = $state<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  $effect(() => {
    for (const n of ui.notifications) {
      if (!timers.has(n.id)) {
        const t = setTimeout(() => {
          ui.dismissNotification(n.id);
          timers.delete(n.id);
        }, 5000);
        timers.set(n.id, t);
      }
    }
  });

  function dismiss(id: number) {
    const t = timers.get(id);
    if (t) { clearTimeout(t); timers.delete(id); }
    ui.dismissNotification(id);
  }

  function closePanel() {
    modals.notificationsOpen = false;
  }
</script>

{#if modals.notificationsOpen}
  <div class="panel-overlay" onclick={closePanel} role="presentation"></div>
  <div class="notifications-panel" role="dialog" aria-label="Notifications">
    <div class="panel-header">
      <span class="panel-title">Notifications</span>
      <button class="close-btn" onclick={closePanel}><X size={14} /></button>
    </div>
    <div class="panel-body">
      {#if ui.notifications.length === 0}
        <p class="empty">No notifications</p>
      {:else}
        {#each ui.notifications as n (n.id)}
          <div class="notification-item" class:success={n.type === 'success'} class:error={n.type === 'error'} class:info={n.type === 'info'}>
            <div class="notif-icon">
              {#if n.type === 'success'}
                <Check size={14} />
              {:else if n.type === 'error'}
                <AlertCircle size={14} />
              {:else}
                <Info size={14} />
              {/if}
            </div>
            <span class="notif-message">{n.message}</span>
            <button class="notif-dismiss" onclick={() => dismiss(n.id)}><X size={12} /></button>
          </div>
        {/each}
      {/if}
    </div>
  </div>
{/if}

<style>
  .panel-overlay { position: fixed; inset: 0; z-index: 999; }
  .notifications-panel {
    position: fixed;
    top: var(--topbar-height, 40px);
    right: 12px;
    width: 320px;
    max-height: 400px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    z-index: 1000;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
  }
  .panel-title { font-size: 13px; font-weight: 600; color: var(--text-primary); }
  .close-btn { color: var(--text-muted); padding: 2px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .panel-body { overflow-y: auto; flex: 1; padding: 6px; }
  .empty { font-size: 12px; color: var(--text-muted); text-align: center; padding: 20px; }
  .notification-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: var(--radius-md);
    transition: background 0.15s;
  }
  .notification-item:hover { background: var(--bg-elevated); }
  .notif-icon {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .notification-item.success .notif-icon { background: rgba(34, 197, 94, 0.15); color: #22c55e; }
  .notification-item.error .notif-icon { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
  .notification-item.info .notif-icon { background: rgba(59, 130, 246, 0.15); color: #3b82f6; }
  .notif-message { font-size: 12px; color: var(--text-secondary); flex: 1; line-height: 1.4; }
  .notif-dismiss {
    color: var(--text-muted);
    padding: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-sm);
    flex-shrink: 0;
  }
  .notif-dismiss:hover { color: var(--text-primary); background: var(--bg-hover); }
</style>
