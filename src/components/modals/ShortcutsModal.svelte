<script lang="ts">
  import { modals } from '../../stores/modals.svelte';
  import { X } from '@lucide/svelte';

  const shortcuts = [
    { category: 'File', items: [
      { keys: 'Ctrl/Cmd + O', action: 'Open Image' },
      { keys: 'Ctrl/Cmd + S', action: 'Save Project' },
      { keys: 'Ctrl/Cmd + Shift + S', action: 'Save As' },
      { keys: 'Ctrl/Cmd + E', action: 'Export' },
    ]},
    { category: 'Edit', items: [
      { keys: 'Ctrl/Cmd + Z', action: 'Undo' },
      { keys: 'Ctrl/Cmd + Shift + Z', action: 'Redo' },
      { keys: 'Ctrl/Cmd + Y', action: 'Redo (alt)' },
      { keys: 'Ctrl/Cmd + X / C / V', action: 'Cut / Copy / Paste' },
      { keys: 'Ctrl/Cmd + A', action: 'Select All' },
      { keys: 'Ctrl/Cmd + D', action: 'Deselect' },
      { keys: 'Delete', action: 'Delete Selected Pixels' },
      { keys: 'Arrows', action: 'Move Layer by 1 px (Shift: 10 px)' },
    ]},
    { category: 'View', items: [
      { keys: 'Ctrl/Cmd + K', action: 'Search Functions' },
      { keys: 'Ctrl/Cmd + 0', action: 'Fit to Screen' },
      { keys: 'Ctrl/Cmd + 1', action: 'Zoom 100%' },
      { keys: 'Ctrl/Cmd + =', action: 'Zoom In' },
      { keys: 'Ctrl/Cmd + -', action: 'Zoom Out' },
      { keys: 'Ctrl/Cmd + Wheel', action: 'Zoom at the Pointer' },
    ]},
    { category: 'Tools', items: [
      { keys: 'V', action: 'Move' },
      { keys: 'M', action: 'Marquee' },
      { keys: 'L', action: 'Lasso' },
      { keys: 'W', action: 'Magic Wand' },
      { keys: 'C', action: 'Crop' },
      { keys: 'I', action: 'Eyedropper' },
      { keys: 'B', action: 'Brush' },
      { keys: 'E', action: 'Eraser' },
      { keys: 'S', action: 'Clone Stamp (Alt+Click: source)' },
      { keys: 'T', action: 'Text' },
      { keys: 'U', action: 'Shape' },
      { keys: 'H', action: 'Hand' },
      { keys: 'Z', action: 'Zoom' },
      { keys: 'Space', action: 'Hand (hold)' },
      { keys: '[ / ]', action: 'Smaller / Larger Brush' },
      { keys: 'Enter / Esc', action: 'Apply / Cancel Crop' },
    ]},
  ];

  function close() { modals.shortcutsOpen = false; }
</script>

{#if modals.shortcutsOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === "Escape") close(); }} role="dialog" aria-label="Keyboard Shortcuts">
      <div class="modal-header">
        <h2>Keyboard Shortcuts</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        {#each shortcuts as group}
          <div class="group">
            <h3>{group.category}</h3>
            {#each group.items as item}
              <div class="shortcut-row">
                <span class="keys">{item.keys}</span>
                <span class="action">{item.action}</span>
              </div>
            {/each}
          </div>
        {/each}
      </div>
      <div class="modal-footer">
        <button class="btn-close" onclick={close}>Close</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 480px; max-width: 90vw; max-height: 80vh; box-shadow: var(--shadow-lg); display: flex; flex-direction: column; }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; overflow-y: auto; flex: 1; }
  .group { margin-bottom: 16px; }
  .group h3 { font-size: 12px; font-weight: 600; color: var(--accent); margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
  .shortcut-row { display: flex; justify-content: space-between; padding: 4px 0; }
  .keys { font-size: 12px; color: var(--text-primary); font-family: monospace; background: var(--bg-elevated); padding: 2px 6px; border-radius: 3px; }
  .action { font-size: 12px; color: var(--text-secondary); }
  .modal-footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--border); flex-shrink: 0; }
  .btn-close { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-close:hover { background: var(--bg-hover); color: var(--text-primary); }
</style>
