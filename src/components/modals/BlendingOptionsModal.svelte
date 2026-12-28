<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../../stores/editor.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { X } from '@lucide/svelte';
  import ColorPicker from '../editor/ColorPicker.svelte';
  import type { LayerStyles, BlendMode } from '../../types/editor';

  const blendModes: BlendMode[] = ['Normal', 'Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten', 'Color Dodge', 'Color Burn', 'Hard Light', 'Soft Light', 'Difference', 'Exclusion', 'Hue', 'Saturation', 'Color', 'Luminosity'];

  const styleSections = [
    { key: 'stroke' as const, label: 'Stroke' },
    { key: 'innerShadow' as const, label: 'Inner Shadow' },
    { key: 'innerGlow' as const, label: 'Inner Glow' },
    { key: 'colorOverlay' as const, label: 'Color Overlay' },
    { key: 'outerGlow' as const, label: 'Outer Glow' },
    { key: 'dropShadow' as const, label: 'Drop Shadow' },
  ];

  let activeSection = $state<string>('stroke');
  const fieldId = (name: string) => `blend-${name}`;

  const defaults = () => ({
    stroke: { enabled: false, size: 1, color: '#000000', position: 'outside' as 'outside' | 'inside' | 'center' },
    innerShadow: { enabled: false, angle: 120, distance: 3, size: 5, color: '#000000', opacity: 75 },
    innerGlow: { enabled: false, size: 5, spread: 0, color: '#ffffff', opacity: 75, blendMode: 'Normal' as BlendMode },
    colorOverlay: { enabled: false, color: '#000000', blendMode: 'Normal' as BlendMode, opacity: 100 },
    outerGlow: { enabled: false, size: 5, spread: 0, color: '#ffffff', opacity: 75, blendMode: 'Normal' as BlendMode },
    dropShadow: { enabled: false, angle: 120, distance: 3, size: 5, spread: 0, color: '#000000', opacity: 75 },
  });

  let stroke = $state(defaults().stroke);
  let innerShadow = $state(defaults().innerShadow);
  let innerGlow = $state(defaults().innerGlow);
  let colorOverlay = $state(defaults().colorOverlay);
  let outerGlow = $state(defaults().outerGlow);
  let dropShadow = $state(defaults().dropShadow);

  $effect(() => {
    if (!modals.blendingOptionsOpen || !modals.blendingOptionsLayerId) return;
    const id = modals.blendingOptionsLayerId;
    untrack(() => {
      const s = editor.layers.find(l => l.id === id)?.styles;
      const d = defaults();
      stroke = { ...d.stroke, ...s?.stroke };
      innerShadow = { ...d.innerShadow, ...s?.innerShadow };
      innerGlow = { ...d.innerGlow, ...s?.innerGlow };
      colorOverlay = { ...d.colorOverlay, ...s?.colorOverlay };
      outerGlow = { ...d.outerGlow, ...s?.outerGlow };
      dropShadow = { ...d.dropShadow, ...s?.dropShadow };
      activeSection = 'stroke';
    });
  });

  function isEnabled(key: string): boolean {
    switch (key) {
      case 'stroke': return stroke.enabled;
      case 'innerShadow': return innerShadow.enabled;
      case 'innerGlow': return innerGlow.enabled;
      case 'colorOverlay': return colorOverlay.enabled;
      case 'outerGlow': return outerGlow.enabled;
      case 'dropShadow': return dropShadow.enabled;
      default: return false;
    }
  }

  function toggleEnabled(key: string) {
    switch (key) {
      case 'stroke': stroke = { ...stroke, enabled: !stroke.enabled }; break;
      case 'innerShadow': innerShadow = { ...innerShadow, enabled: !innerShadow.enabled }; break;
      case 'innerGlow': innerGlow = { ...innerGlow, enabled: !innerGlow.enabled }; break;
      case 'colorOverlay': colorOverlay = { ...colorOverlay, enabled: !colorOverlay.enabled }; break;
      case 'outerGlow': outerGlow = { ...outerGlow, enabled: !outerGlow.enabled }; break;
      case 'dropShadow': dropShadow = { ...dropShadow, enabled: !dropShadow.enabled }; break;
    }
  }

  function close() {
    modals.blendingOptionsOpen = false;
    modals.blendingOptionsLayerId = null;
  }

  function handleOk() {
    if (!modals.blendingOptionsLayerId) return;
    const styles: LayerStyles = {};
    if (stroke.enabled) styles.stroke = { ...stroke };
    if (innerShadow.enabled) styles.innerShadow = { ...innerShadow };
    if (innerGlow.enabled) styles.innerGlow = { ...innerGlow };
    if (colorOverlay.enabled) styles.colorOverlay = { ...colorOverlay };
    if (outerGlow.enabled) styles.outerGlow = { ...outerGlow };
    if (dropShadow.enabled) styles.dropShadow = { ...dropShadow };
    editor.updateLayerStyles(modals.blendingOptionsLayerId, styles);
    close();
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
          {#each styleSections as section}
            <button
              class={['style-nav-item', { active: activeSection === section.key }]}
              onclick={() => activeSection = section.key}
            >
              <input
                type="checkbox"
                checked={isEnabled(section.key)}
                onclick={(e) => { e.stopPropagation(); toggleEnabled(section.key); }}
              />
              <span>{section.label}</span>
            </button>
          {/each}
        </div>
        <div class="styles-content">
          {#if activeSection === 'stroke'}
            <div class="style-section">
              <h3>Stroke</h3>
              <div class="field">
                <label for={fieldId('stroke-size')}>Size: {stroke.size}px</label>
                <input id={fieldId('stroke-size')} type="range" min="0" max="100" value={stroke.size} oninput={(e) => stroke = { ...stroke, size: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={stroke.color} onchange={(c) => stroke = { ...stroke, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('stroke-position')}>Position</label>
                <select id={fieldId('stroke-position')} value={stroke.position} onchange={(e) => stroke = { ...stroke, position: (e.target as HTMLSelectElement).value as any }}>
                  <option value="outside">Outside</option>
                  <option value="inside">Inside</option>
                  <option value="center">Center</option>
                </select>
              </div>
            </div>
          {/if}

          {#if activeSection === 'innerShadow'}
            <div class="style-section">
              <h3>Inner Shadow</h3>
              <div class="field">
                <label for={fieldId('inner-shadow-angle')}>Angle: {innerShadow.angle}°</label>
                <input id={fieldId('inner-shadow-angle')} type="range" min="0" max="360" value={innerShadow.angle} oninput={(e) => innerShadow = { ...innerShadow, angle: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-shadow-distance')}>Distance: {innerShadow.distance}px</label>
                <input id={fieldId('inner-shadow-distance')} type="range" min="0" max="30" value={innerShadow.distance} oninput={(e) => innerShadow = { ...innerShadow, distance: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-shadow-size')}>Size: {innerShadow.size}px</label>
                <input id={fieldId('inner-shadow-size')} type="range" min="0" max="30" value={innerShadow.size} oninput={(e) => innerShadow = { ...innerShadow, size: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={innerShadow.color} onchange={(c) => innerShadow = { ...innerShadow, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-shadow-opacity')}>Opacity: {innerShadow.opacity}%</label>
                <input id={fieldId('inner-shadow-opacity')} type="range" min="0" max="100" value={innerShadow.opacity} oninput={(e) => innerShadow = { ...innerShadow, opacity: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
            </div>
          {/if}

          {#if activeSection === 'innerGlow'}
            <div class="style-section">
              <h3>Inner Glow</h3>
              <div class="field">
                <label for={fieldId('inner-glow-size')}>Size: {innerGlow.size}px</label>
                <input id={fieldId('inner-glow-size')} type="range" min="0" max="30" value={innerGlow.size} oninput={(e) => innerGlow = { ...innerGlow, size: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-glow-spread')}>Spread: {innerGlow.spread}px</label>
                <input id={fieldId('inner-glow-spread')} type="range" min="0" max="30" value={innerGlow.spread} oninput={(e) => innerGlow = { ...innerGlow, spread: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={innerGlow.color} onchange={(c) => innerGlow = { ...innerGlow, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-glow-opacity')}>Opacity: {innerGlow.opacity}%</label>
                <input id={fieldId('inner-glow-opacity')} type="range" min="0" max="100" value={innerGlow.opacity} oninput={(e) => innerGlow = { ...innerGlow, opacity: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('inner-glow-blend')}>Blend Mode</label>
                <select id={fieldId('inner-glow-blend')} value={innerGlow.blendMode} onchange={(e) => innerGlow = { ...innerGlow, blendMode: (e.target as HTMLSelectElement).value as BlendMode }}>
                  {#each blendModes as mode}
                    <option value={mode}>{mode}</option>
                  {/each}
                </select>
              </div>
            </div>
          {/if}

          {#if activeSection === 'colorOverlay'}
            <div class="style-section">
              <h3>Color Overlay</h3>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={colorOverlay.color} onchange={(c) => colorOverlay = { ...colorOverlay, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('color-overlay-blend')}>Blend Mode</label>
                <select id={fieldId('color-overlay-blend')} value={colorOverlay.blendMode} onchange={(e) => colorOverlay = { ...colorOverlay, blendMode: (e.target as HTMLSelectElement).value as BlendMode }}>
                  {#each blendModes as mode}
                    <option value={mode}>{mode}</option>
                  {/each}
                </select>
              </div>
              <div class="field">
                <label for={fieldId('color-overlay-opacity')}>Opacity: {colorOverlay.opacity}%</label>
                <input id={fieldId('color-overlay-opacity')} type="range" min="0" max="100" value={colorOverlay.opacity} oninput={(e) => colorOverlay = { ...colorOverlay, opacity: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
            </div>
          {/if}

          {#if activeSection === 'outerGlow'}
            <div class="style-section">
              <h3>Outer Glow</h3>
              <div class="field">
                <label for={fieldId('outer-glow-size')}>Size: {outerGlow.size}px</label>
                <input id={fieldId('outer-glow-size')} type="range" min="0" max="30" value={outerGlow.size} oninput={(e) => outerGlow = { ...outerGlow, size: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('outer-glow-spread')}>Spread: {outerGlow.spread}px</label>
                <input id={fieldId('outer-glow-spread')} type="range" min="0" max="30" value={outerGlow.spread} oninput={(e) => outerGlow = { ...outerGlow, spread: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={outerGlow.color} onchange={(c) => outerGlow = { ...outerGlow, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('outer-glow-opacity')}>Opacity: {outerGlow.opacity}%</label>
                <input id={fieldId('outer-glow-opacity')} type="range" min="0" max="100" value={outerGlow.opacity} oninput={(e) => outerGlow = { ...outerGlow, opacity: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('outer-glow-blend')}>Blend Mode</label>
                <select id={fieldId('outer-glow-blend')} value={outerGlow.blendMode} onchange={(e) => outerGlow = { ...outerGlow, blendMode: (e.target as HTMLSelectElement).value as BlendMode }}>
                  {#each blendModes as mode}
                    <option value={mode}>{mode}</option>
                  {/each}
                </select>
              </div>
            </div>
          {/if}

          {#if activeSection === 'dropShadow'}
            <div class="style-section">
              <h3>Drop Shadow</h3>
              <div class="field">
                <label for={fieldId('drop-shadow-angle')}>Angle: {dropShadow.angle}°</label>
                <input id={fieldId('drop-shadow-angle')} type="range" min="0" max="360" value={dropShadow.angle} oninput={(e) => dropShadow = { ...dropShadow, angle: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('drop-shadow-distance')}>Distance: {dropShadow.distance}px</label>
                <input id={fieldId('drop-shadow-distance')} type="range" min="0" max="30" value={dropShadow.distance} oninput={(e) => dropShadow = { ...dropShadow, distance: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('drop-shadow-size')}>Size: {dropShadow.size}px</label>
                <input id={fieldId('drop-shadow-size')} type="range" min="0" max="30" value={dropShadow.size} oninput={(e) => dropShadow = { ...dropShadow, size: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <label for={fieldId('drop-shadow-spread')}>Spread: {dropShadow.spread}px</label>
                <input id={fieldId('drop-shadow-spread')} type="range" min="0" max="30" value={dropShadow.spread} oninput={(e) => dropShadow = { ...dropShadow, spread: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
              <div class="field">
                <div class="field-label">Color</div>
                <ColorPicker value={dropShadow.color} onchange={(c) => dropShadow = { ...dropShadow, color: c }} />
              </div>
              <div class="field">
                <label for={fieldId('drop-shadow-opacity')}>Opacity: {dropShadow.opacity}%</label>
                <input id={fieldId('drop-shadow-opacity')} type="range" min="0" max="100" value={dropShadow.opacity} oninput={(e) => dropShadow = { ...dropShadow, opacity: parseInt((e.target as HTMLInputElement).value) }} />
              </div>
            </div>
          {/if}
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
  .modal-body { display: flex; min-height: 360px; }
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
  .field select { height: 26px; font-size: 12px; padding: 0 4px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); }
  .modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
  .btn-cancel { padding: 6px 16px; border-radius: var(--radius-md); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; }
  .btn-cancel:hover { background: var(--bg-hover); color: var(--text-primary); }
  .btn-primary { padding: 6px 16px; border-radius: var(--radius-md); background: var(--accent); color: white; font-size: 13px; font-weight: 500; }
  .btn-primary:hover { background: var(--accent-strong); }
</style>
