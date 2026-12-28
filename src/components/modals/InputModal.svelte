<script lang="ts">
  import { modals } from '../../stores/modals.svelte';
  import { X } from '@lucide/svelte';
  import { tick } from 'svelte';

  let inputEl: HTMLInputElement | undefined = $state();
  let localValue = $state('');
  let shakeError = $state(false);

  $effect(() => {
    if (modals.inputOpen) {
      localValue = modals.inputValue;
      tick().then(() => inputEl?.focus());
    }
  });

  function close() {
    modals.resolveInput(null);
  }

  function confirm() {
    // A number field hands over a number, or null when it is empty.
    const trimmed = String(localValue ?? '').trim();
    if (!trimmed) {
      shakeError = true;
      setTimeout(() => { shakeError = false; }, 400);
      return;
    }
    if (modals.inputType === 'number') {
      const num = parseFloat(trimmed);
      if (isNaN(num)) {
        shakeError = true;
        setTimeout(() => { shakeError = false; }, 400);
        return;
      }
      if (modals.inputMin !== undefined && num < parseFloat(modals.inputMin)) {
        shakeError = true;
        setTimeout(() => { shakeError = false; }, 400);
        return;
      }
      if (modals.inputMax !== undefined && num > parseFloat(modals.inputMax)) {
        shakeError = true;
        setTimeout(() => { shakeError = false; }, 400);
        return;
      }
    }
    modals.resolveInput(trimmed);
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirm();
    }
    if (e.key === 'Escape') {
      close();
    }
  }
</script>

{#if modals.inputOpen}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-overlay" onclick={close} onkeydown={(e) => { if (e.key === 'Escape') close(); }}>
    <div
      class="modal"
      onclick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label={modals.inputTitle}
      aria-modal="true"
      tabindex="-1"
      onkeydown={onKeydown}
    >
      <div class="modal-header">
        <h2>{modals.inputTitle}</h2>
        <button class="close-btn" onclick={close} aria-label="Close"><X size={16} /></button>
      </div>
      <div class="modal-body">
        <input
          bind:this={inputEl}
          type={modals.inputType === 'number' ? 'number' : 'text'}
          bind:value={localValue}
          placeholder={modals.inputPlaceholder}
          min={modals.inputMin}
          max={modals.inputMax}
          class={['modal-input', { shake: shakeError }]}
          onkeydown={onKeydown}
        />
        {#if shakeError}
          <span class="error-text">Please enter a valid value</span>
        {/if}
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={close}>Cancel</button>
        <button class="btn-primary" onclick={confirm}>OK</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.15s ease;
  }
  .modal {
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    width: 380px;
    max-width: 90vw;
    box-shadow: var(--shadow-lg);
    animation: slideUp 0.2s ease;
  }
  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
  }
  .modal-header h2 {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }
  .close-btn {
    color: var(--text-muted);
    padding: 4px;
    display: flex;
    border-radius: var(--radius-sm);
    transition: all 0.12s;
  }
  .close-btn:hover {
    color: var(--text-primary);
    background: var(--bg-elevated);
  }
  .modal-body {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .modal-input {
    width: 100%;
    padding: 8px 12px;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    color: var(--text-primary);
    font-size: 14px;
    font-family: var(--font-sans);
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
    box-sizing: border-box;
  }
  .modal-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent-dim);
  }
  .modal-input.shake {
    animation: shake 0.4s ease;
    border-color: var(--danger);
  }
  .error-text {
    font-size: 12px;
    color: var(--danger);
  }
  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 20px;
    border-top: 1px solid var(--border);
  }
  .btn-cancel {
    padding: 7px 18px;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 13px;
    transition: all 0.12s;
  }
  .btn-cancel:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }
  .btn-primary {
    padding: 7px 18px;
    border-radius: var(--radius-md);
    background: var(--accent);
    color: white;
    font-size: 13px;
    font-weight: 500;
    transition: all 0.12s;
  }
  .btn-primary:hover {
    background: var(--accent-strong);
  }
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(8px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-6px); }
    40% { transform: translateX(6px); }
    60% { transform: translateX(-4px); }
    80% { transform: translateX(4px); }
  }
</style>
