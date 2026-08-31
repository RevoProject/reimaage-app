<script lang="ts">
  import { ui } from '../../stores/ui.svelte';
  import { adjustmentItems } from '../../data/sampleAssets';
  import { modals } from '../../stores/modals.svelte';
  import { editor } from '../../stores/editor.svelte';
  import {
    X, Sun, BarChart3, TrendingUp, Aperture, Palette,
    CircleDot, Scale, Contrast, Sparkles, Blend
  } from 'lucide-svelte';

  const iconMap: Record<string, any> = {
    Sun, BarChart3, TrendingUp, Aperture, Palette,
    CircleDot, Scale, Contrast, Sparkles, Blend,
  };

  let activeAdjustment = $state<string | null>(null);

  function selectAdjustment(id: string) {
    activeAdjustment = activeAdjustment === id ? null : id;
    switch (id) {
      case 'brightness': modals.brightnessOpen = true; break;
      case 'hue-saturation': modals.hueSatOpen = true; break;
      case 'levels': modals.levelsOpen = true; break;
      case 'curves': modals.curvesOpen = true; break;
      case 'exposure': editor.adjustLayer(editor.activeLayerId, 'exposure', 50); break;
      case 'vibrance': modals.vibranceOpen = true; break;
      case 'color-balance': modals.colorBalanceOpen = true; break;
      case 'b&w': editor.adjustLayer(editor.activeLayerId, 'grayscale', true); break;
      case 'photo-filter': modals.photoFilterOpen = true; break;
      case 'invert': editor.adjustLayer(editor.activeLayerId, 'invert', true); break;
      default: ui.addNotification(`${id} — coming soon`, 'info'); break;
    }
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
      <p class="section-label">Add an adjustment</p>
      <div class="adj-grid">
        {#each adjustmentItems as item}
          {@const Icon = iconMap[item.icon]}
          <button
            class="adj-btn"
            class:active={activeAdjustment === item.id}
            onclick={() => selectAdjustment(item.id)}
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
  .section-label { font-size: 11px; color: var(--text-muted); margin-bottom: 8px; }
  .adj-grid { display: flex; flex-wrap: wrap; gap: 4px; }
  .adj-btn { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: var(--radius-md); color: var(--text-secondary); border: 1px solid var(--border); transition: all 0.12s; }
  .adj-btn:hover { color: var(--text-primary); background: var(--bg-elevated); border-color: var(--border-light); }
  .adj-btn.active { color: var(--accent); background: var(--accent-dim); border-color: var(--accent); }
</style>
