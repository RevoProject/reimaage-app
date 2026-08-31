<script lang="ts">
  import { modals } from '../../stores/modals.svelte';
  import { X, AlertTriangle } from 'lucide-svelte';
  function close() { modals.psdExportOpen = false; }
</script>

{#if modals.psdExportOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} role="dialog" aria-label="PSD Export">
      <div class="modal-header">
        <h2>Export as PSD Project</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="warning-icon"><AlertTriangle size={32} /></div>
        <p>PSD export is experimental and not yet available in this MVP.</p>
        <p class="muted">Basic raster layer export is planned for a future version. For now, please use PNG or JPEG export.</p>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={close}>Close</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 400px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; }
  .warning-icon { color: var(--warning); }
  .modal-body p { font-size: 13px; color: var(--text-primary); }
  .muted { font-size: 12px !important; color: var(--text-muted) !important; }
  .modal-footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
</style>
