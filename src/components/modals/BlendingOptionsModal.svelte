<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from '@lucide/svelte';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import { blendModes } from '../../lib/rendering/blend';
  import type { GradientStop, HistoryEntry, LayerStyles } from '../../types/editor';

  type Key = keyof LayerStyles;
  type Values = Record<string, any>;
  /** What a field edits: a number with a slider, a colour, a choice, a check mark or the ends of a gradient. */
  type Field = { name: string; label: string } & (
    { type: 'range'; min?: number; max: number; unit: string } | { type: 'color' } | { type: 'check' } | { type: 'blend' } |
    { type: 'choice'; options: [value: string, label: string][] } | { type: 'stop'; end: 0 | 1 });

  const range = (name: string, label: string, max: number, unit = 'px', min = 0): Field => ({ type: 'range', name, label, max, unit, min });
  const angle = range('angle', 'Angle', 360, '°');
  const size = range('size', 'Size', 250);
  const opacity = range('opacity', 'Opacity', 100, '%');
  const color: Field = { type: 'color', name: 'color', label: 'Color' };
  const blend: Field = { type: 'blend', name: 'blendMode', label: 'Blend Mode' };

  /** In the order of Photoshop's list. */
  const sections: { key: Key; label: string; defaults: Values; fields: Field[] }[] = [
    {
      key: 'bevel', label: 'Bevel & Emboss',
      defaults: {
        style: 'inner', direction: 'up', depth: 100, size: 7, soften: 0, angle: 120, altitude: 30,
        highlightColor: '#ffffff', highlightOpacity: 50, shadowColor: '#000000', shadowOpacity: 50, highlightMode: 'Screen', shadowMode: 'Multiply',
      },
      fields: [
        { type: 'choice', name: 'style', label: 'Style', options: [['inner', 'Inner Bevel'], ['outer', 'Outer Bevel'], ['emboss', 'Emboss']] },
        { type: 'choice', name: 'direction', label: 'Direction', options: [['up', 'Up'], ['down', 'Down']] },
        range('depth', 'Depth', 1000, '%', 1), size, range('soften', 'Soften', 16), angle, range('altitude', 'Altitude', 90, '°'),
        { type: 'color', name: 'highlightColor', label: 'Highlight' }, range('highlightOpacity', 'Highlight Opacity', 100, '%'),
        { type: 'color', name: 'shadowColor', label: 'Shadow' }, range('shadowOpacity', 'Shadow Opacity', 100, '%'),
      ],
    },
    {
      key: 'stroke', label: 'Stroke', defaults: { size: 3, color: '#000000', position: 'outside', opacity: 100, blendMode: 'Normal' },
      fields: [size, color, { type: 'choice', name: 'position', label: 'Position', options: [['outside', 'Outside'], ['inside', 'Inside'], ['center', 'Center']] }, blend, opacity],
    },
    { key: 'innerShadow', label: 'Inner Shadow', defaults: { angle: 120, distance: 3, size: 5, color: '#000000', opacity: 75, blendMode: 'Multiply' }, fields: [angle, range('distance', 'Distance', 250), size, color, blend, opacity] },
    { key: 'innerGlow', label: 'Inner Glow', defaults: { size: 5, spread: 0, color: '#ffffff', opacity: 75, blendMode: 'Normal' }, fields: [size, range('spread', 'Spread', 250), color, opacity, blend] },
    {
      key: 'satin', label: 'Satin', defaults: { angle: 19, distance: 11, size: 14, invert: true, color: '#000000', opacity: 50, blendMode: 'Multiply' },
      fields: [angle, range('distance', 'Distance', 250), size, { type: 'check', name: 'invert', label: 'Invert' }, color, blend, opacity],
    },
    { key: 'colorOverlay', label: 'Color Overlay', defaults: { color: '#000000', blendMode: 'Normal', opacity: 100 }, fields: [color, blend, opacity] },
    {
      key: 'gradientOverlay', label: 'Gradient Overlay',
      defaults: { stops: [{ at: 0, color: '#000000', opacity: 1 }, { at: 1, color: '#ffffff', opacity: 1 }], style: 'linear', angle: 90, scale: 100, reverse: false, opacity: 100, blendMode: 'Normal' },
      fields: [
        { type: 'stop', name: 'from', label: 'From', end: 0 }, { type: 'stop', name: 'to', label: 'To', end: 1 },
        { type: 'choice', name: 'style', label: 'Style', options: [['linear', 'Linear'], ['radial', 'Radial'], ['angle', 'Angle'], ['reflected', 'Reflected'], ['diamond', 'Diamond']] },
        { type: 'check', name: 'reverse', label: 'Reverse' }, angle, range('scale', 'Scale', 150, '%', 10), blend, opacity,
      ],
    },
    { key: 'outerGlow', label: 'Outer Glow', defaults: { size: 5, spread: 0, color: '#ffffff', opacity: 75, blendMode: 'Normal' }, fields: [size, range('spread', 'Spread', 250), color, opacity, blend] },
    { key: 'dropShadow', label: 'Drop Shadow', defaults: { angle: 120, distance: 3, size: 5, spread: 0, color: '#000000', opacity: 75, blendMode: 'Multiply' }, fields: [angle, range('distance', 'Distance', 250), size, range('spread', 'Spread', 250), color, blend, opacity] },
  ];

  let activeSection = $state<Key>('stroke');
  let values = $state<Record<Key, Values>>(read(undefined));
  let before: HistoryEntry | null = null;
  const active = $derived(sections.find(s => s.key === activeSection)!);
  const current = $derived(values[activeSection]);
  const fieldId = (name: string) => `blend-${activeSection}-${name}`;

  function read(styles: LayerStyles | undefined) {
    return Object.fromEntries(sections.map(s => [s.key, { enabled: false, ...structuredClone(s.defaults), ...$state.snapshot(styles?.[s.key]) }])) as unknown as Record<Key, Values>;
  }

  $effect(() => {
    if (!modals.blendingOptionsOpen || !modals.blendingOptionsLayerId) return;
    const id = modals.blendingOptionsLayerId;
    untrack(() => {
      const styles = editor.layers.find(l => l.id === id)?.styles;
      before = editor.captureState('Layer Styles');
      values = read(styles);
      activeSection = sections.find(s => values[s.key].enabled)?.key ?? 'stroke';
    });
  });

  /** Every change is visible at once and enters the history only with OK. */
  function preview() {
    const id = modals.blendingOptionsLayerId;
    if (!id) return;
    const styles = Object.fromEntries(Object.entries($state.snapshot(values)).filter(([, v]) => v.enabled));
    editor.setLayerStyles(id, styles as LayerStyles);
  }

  function set(name: string, value: unknown) {
    // Whoever changes a setting wants to see the effect.
    values[activeSection] = { ...values[activeSection], enabled: true, [name]: value };
    preview();
  }

  function setStop(end: 0 | 1, picked: string) {
    const stops = values.gradientOverlay.stops as GradientStop[];
    const edge = stops[end ? stops.length - 1 : 0], other = stops[end ? 0 : stops.length - 1];
    set('stops', (end ? [other, { ...edge, color: picked }] : [{ ...edge, color: picked }, other]).map((s, i) => ({ ...s, at: i })));
  }

  function toggle(key: Key) {
    values[key] = { ...values[key], enabled: !values[key].enabled };
    activeSection = key;
    preview();
  }

  function finish() {
    before = null;
    modals.blendingOptionsOpen = false;
    modals.blendingOptionsLayerId = null;
  }
  function close() {
    if (before) editor.restoreState(before);
    finish();
  }
  function handleOk() {
    if (before) { preview(); editor.commitHistory(before); }
    finish();
  }
</script>

{#if modals.blendingOptionsOpen}
  <div class="modal-overlay" onclick={close} role="presentation">
    <div class="modal" onclick={(e) => e.stopPropagation()} tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') close(); }} role="dialog" aria-label="Blending Options">
      <div class="modal-header">
        <h2>Layer Styles</h2>
        <button class="close-btn" onclick={close}><X size={16} /></button>
      </div>
      <div class="modal-body">
        <div class="styles-sidebar">
          {#each sections as section}
            <button class={['style-nav-item', { active: activeSection === section.key }]} onclick={() => activeSection = section.key}>
              <input type="checkbox" checked={values[section.key].enabled} aria-label={`Use ${section.label}`} onclick={(e) => { e.stopPropagation(); toggle(section.key); }} />
              <span>{section.label}</span>
            </button>
          {/each}
        </div>
        <div class="styles-content">
          <div class="style-section">
            <h3>{active.label}</h3>
            {#each active.fields as f (activeSection + f.name)}
              <div class="field">
                {#if f.type === 'range'}
                  <label for={fieldId(f.name)}>{f.label}: {Math.round(current[f.name])}{f.unit}</label>
                  <input id={fieldId(f.name)} type="range" min={f.min} max={f.max} value={current[f.name]} oninput={(e) => set(f.name, parseInt(e.currentTarget.value))} />
                {:else if f.type === 'color'}
                  <div class="field-label">{f.label}</div>
                  <ColorPicker value={current[f.name]} onchange={(c) => set(f.name, c)} />
                {:else if f.type === 'stop'}
                  <div class="field-label">{f.label}</div>
                  <ColorPicker value={current.stops.at(f.end ? -1 : 0).color} onchange={(c) => setStop(f.end, c)} />
                {:else if f.type === 'check'}
                  <label for={fieldId(f.name)}>{f.label}</label>
                  <input id={fieldId(f.name)} type="checkbox" checked={current[f.name]} onchange={(e) => set(f.name, e.currentTarget.checked)} />
                {:else}
                  <label for={fieldId(f.name)}>{f.label}</label>
                  <select id={fieldId(f.name)} value={current[f.name]} onchange={(e) => set(f.name, e.currentTarget.value)}>
                    {#each f.type === 'blend' ? blendModes.map(m => [m, m]) : f.options as [id, label]}<option value={id}>{label}</option>{/each}
                  </select>
                {/if}
              </div>
            {/each}
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick={close}>Cancel</button>
        <button class="btn-primary" onclick={handleOk}>OK</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1000; }
  .modal { background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius-lg); width: 600px; max-width: 90vw; box-shadow: var(--shadow-lg); }
  .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border); }
  .modal-header h2 { font-size: 16px; font-weight: 600; }
  .close-btn { color: var(--text-muted); padding: 4px; display: flex; border-radius: var(--radius-sm); }
  .close-btn:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .modal-body { display: flex; height: 400px; max-height: 60vh; }
  .styles-sidebar { width: 170px; border-right: 1px solid var(--border); padding: 8px 0; flex-shrink: 0; }
  .style-nav-item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 12px; font-size: 12px; color: var(--text-secondary); text-align: left; }
  .style-nav-item:hover { background: var(--bg-elevated); }
  .style-nav-item.active { background: var(--accent-dim); color: var(--text-primary); }
  .style-nav-item input[type="checkbox"] { width: 13px; height: 13px; accent-color: var(--accent); flex-shrink: 0; }
  .styles-content { flex: 1; padding: 16px 20px; overflow-y: auto; }
  .style-section { display: flex; flex-direction: column; gap: 12px; }
  .style-section h3 { font-size: 13px; font-weight: 600; color: var(--text-primary); margin: 0; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label, .field-label { font-size: 11px; color: var(--text-secondary); }
  .field input[type="range"] { width: 100%; }
  .field input[type="checkbox"] { width: 13px; height: 13px; accent-color: var(--accent); color-scheme: dark; }
  .field select { height: 26px; font-size: 12px; padding: 0 4px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
</style>
