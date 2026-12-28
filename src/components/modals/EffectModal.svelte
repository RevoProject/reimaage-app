<script lang="ts">
  import { untrack } from 'svelte';
  import { X } from '@lucide/svelte';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import { effects, type EffectValues } from '../../data/effects';
  import { startAdjustment, startFilter, type AdjustmentSession, type FilterSession } from '../../services/effectSession';
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { ui } from '../../stores/ui.svelte';

  const current = $derived(modals.effect ? effects[modals.effect] : undefined);

  let values = $state<EffectValues>({});
  let preview = $state(true);
  let busy = $state(false);
  let adjustment: AdjustmentSession | null = null;
  let filter: FilterSession | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const defaults = () => Object.fromEntries(current!.fields.map(f => [f.key, f.default]));

  $effect(() => {
    if (!current) return;
    untrack(() => {
      preview = true;
      busy = false;
      if (current.kind === 'adjustment') {
        adjustment = startAdjustment(current.title);
        values = { ...defaults(), ...current.read(adjustment.original) };
      } else {
        if (!editor.paintableLayer()) { modals.effect = null; return; }
        filter = startFilter(current.title);
        values = defaults();
      }
      update(0);
    });
    return () => { clearTimeout(timer); adjustment = null; filter = null; };
  });

  async function applyFilter() {
    if (current?.kind !== 'filter' || !filter) return;
    const session = filter;
    if (await session.apply(current.filter, $state.snapshot(values) as Record<string, number>) && modals.effect === 'remove-bg') {
      // The document colour would hide the result.
      if (editor.layers[0].id === editor.activeLayerId) editor.setBackground('transparent');
    }
  }

  function update(delay = 80) {
    clearTimeout(timer);
    if (!current) return;
    if (!preview) { (adjustment ?? filter)?.reset(); return; }
    if (current.kind === 'adjustment') adjustment?.set(current.write($state.snapshot(values)));
    else timer = setTimeout(() => { applyFilter().catch(failed); }, delay);
  }

  function setValue(key: string, value: number | string) {
    values = { ...values, [key]: value };
    update();
  }

  function failed(err: unknown) {
    console.error(err);
    ui.notify(`${current?.title ?? 'Filter'} failed.`, 'error');
    cancel();
  }

  async function ok() {
    if (!current || busy) return;
    clearTimeout(timer);
    busy = true;
    try {
      if (current.kind === 'adjustment') {
        adjustment?.set(current.write($state.snapshot(values)));
        adjustment?.commit();
      } else {
        await applyFilter();
        filter?.commit();
      }
      modals.effect = null;
    } catch (err) { failed(err); }
    busy = false;
  }

  function cancel() {
    clearTimeout(timer);
    (adjustment ?? filter)?.cancel();
    modals.effect = null;
  }

  function reset() {
    values = defaults();
    update();
  }
</script>

{#if current}
  <div class="modal-overlay" onclick={cancel} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') cancel(); }} role="dialog" aria-label={current.title}>
      <div class="modal-header">
        <h2>{current.title}</h2>
        <button class="close-btn" onclick={cancel} aria-label="Close"><X size={16} /></button>
      </div>
      <div class="modal-body">
        {#if current.hint}<p class="hint">{current.hint}</p>{/if}
        {#each current.fields as field (field.key)}
          <div class="field">
            {#if field.type === 'color'}
              <ColorPicker value={String(values[field.key] ?? field.default)} label={field.label} onchange={(v) => setValue(field.key, v)} />
            {:else}
              <label for="effect-{field.key}">{field.label}: <span class="val">{values[field.key]}{field.unit}</span></label>
              <input id="effect-{field.key}" type="range" min={field.min} max={field.max} step={field.step} value={values[field.key]}
                oninput={(e) => setValue(field.key, parseFloat(e.currentTarget.value))} />
            {/if}
          </div>
        {/each}
        <label class="checkbox-label">
          <input type="checkbox" checked={preview} onchange={(e) => { preview = e.currentTarget.checked; update(); }} />
          Preview
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn-reset" onclick={reset}>Reset</button>
        <button class="btn-cancel" onclick={cancel}>Cancel</button>
        <button class="btn-primary" onclick={ok} disabled={busy}>{busy ? 'Applying...' : 'OK'}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 380px; max-width: 90vw; max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
  .hint { font-size: 12px; color: var(--text-muted); line-height: 1.5; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; color: var(--text-secondary); }
  .val { color: var(--text-primary); font-weight: 500; }
  .field input[type="range"] { width: 100%; }
  .checkbox-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
  .checkbox-label input[type="checkbox"] { accent-color: var(--accent); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-reset { padding: 6px 12px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; margin-right: auto; }
  .btn-reset:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
  .btn-primary:disabled { opacity: 0.6; }
</style>
