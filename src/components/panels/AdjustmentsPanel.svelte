<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { adjustmentItems } from '../../data/sampleAssets';
  import { runAction } from '../../services/actions';
  import { editor } from '../../stores/editor.svelte';
  import {
    X, Sun, BarChart3, TrendingUp, Aperture, Palette,
    CircleDot, Scale, Contrast, Sparkles, Blend
  } from '@lucide/svelte';

  const iconMap: Record<string, any> = {
    Sun, BarChart3, TrendingUp, Aperture, Palette,
    CircleDot, Scale, Contrast, Sparkles, Blend,
  };

  /** New layers change everything below them, otherwise only the active layer changes. */
  let asLayer = $state(false);

  /** An adjustment is highlighted while it is applied to the active layer. */
  function isApplied(id: string): boolean {
    const a = editor.activeLayer?.adjustments;
    if (!a) return false;
    switch (id) {
      case 'brightness': return !!(a.brightness || a.contrast);
      case 'levels': return !!a.levels;
      case 'curves': return !!a.curves;
      case 'exposure': return !!a.exposure;
      case 'vibrance': return !!a.vibrance;
      case 'hue-sat': return !!(a.hue || a.saturation || a.lightness);
      case 'color-balance': return !!(a.colorBalance?.red || a.colorBalance?.green || a.colorBalance?.blue);
      case 'bw': return !!a.bw || a.grayscale;
      case 'photo-filter': return !!a.photoFilter?.density;
      case 'channel-mixer': return !!a.channelMixer;
    }
    return false;
  }
</script>

{#if ui.adjustmentsOpen}
  <div class="panel">
    <div class="panel-header">
      <span>Adjustments</span>
      <button onclick={() => ui.toggleAdjustments()}>
        <X size={14} />
      </button>
    </div>
    <div class="adjustments-body">
      <div class="section-label">
        <span>Add an adjustment</span>
        <label title="Changes all layers below and can be edited, hidden or masked later"><input type="checkbox" bind:checked={asLayer} />As new layer</label>
      </div>
      <div class="adj-grid">
        {#each adjustmentItems as item}
          {const Icon = $derived(iconMap[item.icon])}
          <button
            class={['adj-btn', { active: isApplied(item.id) }]}
            onclick={() => runAction(asLayer ? `new-adjustment:${item.id}` : item.id)}
            title={item.label}
          >
            {#if Icon}
              <Icon size={16} strokeWidth={1.5} />
            {/if}
          </button>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .panel { border-bottom: 1px solid var(--border); }
  .panel-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; font-size: 12px; font-weight: 600; color: var(--text-primary); border-bottom: 1px solid var(--border); }
  .panel-header button { color: var(--text-muted); padding: 2px; display: flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); }
  .panel-header button:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .adjustments-body { padding: 8px 12px; }
  .section-label input { color-scheme: dark; }
  .section-label label { display: flex; align-items: center; gap: 4px; cursor: pointer; }
  .section-label { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted); margin-bottom: 8px; }
  .adj-grid { display: flex; flex-wrap: wrap; gap: 4px; }
  .adj-btn { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); border: 1px solid var(--border); transition: all 0.12s; }
  .adj-btn:hover { color: var(--text-primary); background: var(--bg-elevated); border-color: var(--border-light); }
  .adj-btn.active { color: var(--accent); background: var(--accent-dim); border-color: var(--accent); }
</style>
