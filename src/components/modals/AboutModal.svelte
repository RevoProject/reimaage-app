<script lang="ts">
  import { modals } from '../../stores/modals.svelte';
  import { X } from '@lucide/svelte';

  function close() { modals.aboutOpen = false; }
</script>

{#if modals.aboutOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="About ReImaage">
      <div class="modal-header">
        <h2>About ReImaage</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="logo-area">
          <span class="logo-icon">R</span>
          <span class="logo-text">ReImaage</span>
        </div>
        <p class="desc">A privacy-first, offline-first image editor.</p>
        <p class="version">Version 0.4.0</p>
        <p class="tech">Built with Svelte 5, TypeScript, and Vite</p>
        <p class="tech"><a href="/third-party-notices.txt" target="_blank" rel="noopener">Third-party licenses</a></p>
      </div>
      <div class="modal-footer">
        <button class="btn-close" onclick={close}>Close</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 340px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 24px 20px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .logo-area { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .logo-icon { width: 36px; height: 36px; background: var(--accent); border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 20px; color: white; }
  .logo-text { font-size: 22px; font-weight: 700; }
  .desc { font-size: 13px; color: var(--text-secondary); }
  .version { font-size: 12px; color: var(--text-muted); }
  .tech { font-size: 11px; color: var(--text-muted); }
  .modal-footer { display: flex; justify-content: center; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-close { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-close:hover { background: var(--bg-hover); color: var(--text-primary); }
</style>
