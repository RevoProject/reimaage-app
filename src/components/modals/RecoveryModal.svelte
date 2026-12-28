<script lang="ts">
  import { modals } from '../../stores/modals.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { editor } from '../../stores/editor.svelte';
  import { deserializeProject } from '../../services/projectSerializer';
  import { clearRecoveryData } from '../../lib/persistence/projectRecovery';

  async function restore() {
    modals.recoveryOpen = false;
    try {
      await editor.loadProject(deserializeProject(modals.recoveryData));
      editor.markModified();
    } catch (e) {
      console.error('Recovery failed:', e);
      ui.notify('The unsaved project could not be recovered.', 'error');
    }
  }

  function discard() {
    modals.recoveryOpen = false;
    clearRecoveryData();
  }
</script>

{#if modals.recoveryOpen}
  <div class="modal-overlay" role="presentation">
    <div class="modal" role="dialog" aria-label="Recovery" tabindex="-1">
      <div class="modal-header">
        <h2>Unsaved Project Found</h2>
      </div>
      <div class="modal-body">
        <p>A previously unsaved project was detected. Would you like to recover it?</p>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={discard}>Discard</button>
        <button class="btn-primary" onclick={restore}>Restore</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 380px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .modal-body { padding: 16px 20px; }
  .modal-body p { font-size: 13px; color: var(--text-secondary); line-height: 1.5; }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
</style>
