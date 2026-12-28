/** PSD import and export. The library is loaded only when it is needed. */
import type { BlendMode, Layer, LayerStyles } from '../types/editor';
import { drawLayers, makeCanvas } from '../lib/rendering/composite';
import { childrenOf } from '../lib/layers/layerTree';
import { defaultAdjustments } from '../lib/pixels';
import { editor } from '../stores/editor.svelte';
import { validateDimensions } from './imageUtils';
import { fromPsdAdjustment, toHex, toPsdAdjustments } from './psdAdjustments';
import type { BlendMode as PsdBlendMode, Layer as PsdLayer, LayerMaskData } from 'ag-psd';

const toPsdMode = (mode: BlendMode) => mode.toLowerCase() as PsdBlendMode;
const modes: BlendMode[] = ['Normal', 'Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten', 'Color Dodge', 'Color Burn',
  'Hard Light', 'Soft Light', 'Difference', 'Exclusion', 'Hue', 'Saturation', 'Color', 'Luminosity'];
const findMode = (mode?: string) => modes.find(m => m.toLowerCase() === mode);
const fromPsdMode = (mode?: string) => findMode(mode) ?? 'Normal';

// --- Export ----------------------------------------------------------------------

export async function exportPsd(): Promise<Blob> {
  const { writePsd } = await import('ag-psd');
  const { width, height, background } = editor.canvas;
  const composite = makeCanvas(width, height);
  const ctx = composite.getContext('2d')!;

  const convert = (parent?: string): PsdLayer[] => childrenOf(editor.layers, parent).flatMap((layer): PsdLayer[] => {
    const common: PsdLayer = {
      name: layer.name, opacity: layer.opacity / 100, hidden: !layer.visible, blendMode: toPsdMode(layer.blendMode), clipping: !!layer.clipped,
    };
    const mask: LayerMaskData | undefined = layer.mask?.canvas && {
      canvas: grayMask(layer.mask.canvas), left: 0, top: 0, right: width, bottom: height, defaultColor: 0, disabled: !layer.mask.enabled,
    };
    if (layer.type === 'group') {
      const through = layer.blendMode === 'Normal' && layer.opacity === 100;
      return [{ ...common, blendMode: through ? 'pass through' : common.blendMode, mask, opened: !layer.collapsed, children: convert(layer.id) }];
    }
    if (layer.type === 'adjustment') return toPsdAdjustments(layer.adjustments ?? defaultAdjustments()).map(adjustment => ({ ...common, mask, adjustment }));
    // Text, adjustments of the layer itself, its mask and styles become pixels; opacity and blend mode stay editable.
    const canvas = makeCanvas(width, height);
    drawLayers(canvas.getContext('2d')!, [{ ...layer, visible: true, opacity: 100, blendMode: 'Normal', clipped: false }], editor.layerCanvases, width, height);
    return [{ ...common, canvas, left: 0, top: 0 }];
  });

  const children = convert();
  if (background !== 'transparent') {
    const fill = makeCanvas(width, height);
    for (const c of [fill.getContext('2d')!, ctx]) { c.fillStyle = background; c.fillRect(0, 0, width, height); }
    children.unshift({ name: 'Background Color', canvas: fill, left: 0, top: 0 });
  }
  drawLayers(ctx, editor.layers, editor.layerCanvases, width, height);
  return new Blob([writePsd({ width, height, children, canvas: composite })], { type: 'image/vnd.adobe.photoshop' });
}

/** Our masks use transparency, those in PSD files use brightness. */
function grayMask(mask: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeCanvas(mask.width, mask.height);
  const ctx = c.getContext('2d')!;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(mask, 0, 0);
  return c;
}

// --- Import ----------------------------------------------------------------------

function readMask(mask: LayerMaskData | undefined, width: number, height: number): Layer['mask'] {
  if (!mask?.canvas) return undefined;
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = mask.defaultColor ? '#ffffff' : '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(mask.canvas, mask.left ?? 0, mask.top ?? 0);
  const image = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < image.data.length; i += 4) { image.data[i + 3] = image.data[i]; image.data.fill(255, i, i + 3); }
  ctx.putImageData(image, 0, 0);
  return { enabled: !mask.disabled, canvas: c };
}

function readStyles(effects: PsdLayer['effects'], lost: Set<string>): LayerStyles | undefined {
  if (!effects || effects.disabled) return undefined;
  const px = (v: { value: number } | undefined, fallback = 0) => v?.value ?? fallback;
  const percent = (v: number | undefined) => Math.round((v ?? 1) * 100);
  const out: LayerStyles = {};
  const { dropShadow, innerShadow, outerGlow, innerGlow, solidFill, stroke } = effects;
  const shadow = dropShadow?.find(e => e.enabled), inner = innerShadow?.find(e => e.enabled);
  const fill = solidFill?.find(e => e.enabled), line = stroke?.find(e => e.enabled);
  if (shadow) {
    out.dropShadow = {
      enabled: true, angle: shadow.angle ?? 120, distance: px(shadow.distance), size: px(shadow.size), spread: (px(shadow.choke) * px(shadow.size)) / 100,
      color: toHex(shadow.color, '#000000'), opacity: percent(shadow.opacity),
    };
  }
  if (inner) out.innerShadow = { enabled: true, angle: inner.angle ?? 120, distance: px(inner.distance), size: px(inner.size), color: toHex(inner.color, '#000000'), opacity: percent(inner.opacity) };
  const glow = (g: NonNullable<typeof outerGlow>) => ({
    enabled: true, size: px(g.size), spread: (px(g.choke) * px(g.size)) / 100, color: toHex(g.color, '#ffffff'), opacity: percent(g.opacity), blendMode: fromPsdMode(g.blendMode),
  });
  if (outerGlow?.enabled) out.outerGlow = glow(outerGlow);
  if (innerGlow?.enabled) out.innerGlow = glow(innerGlow);
  if (fill) out.colorOverlay = { enabled: true, color: toHex(fill.color, '#000000'), blendMode: fromPsdMode(fill.blendMode), opacity: percent(fill.opacity) };
  if (line?.fillType === 'color' || (line && !line.fillType)) out.stroke = { enabled: true, size: px(line.size, 1), color: toHex(line.color, '#000000'), position: line.position ?? 'outside' };
  else if (line) lost.add('gradient and pattern strokes');
  if (effects.bevel?.enabled) lost.add('bevel');
  if (effects.satin?.enabled) lost.add('satin');
  if (effects.gradientOverlay?.some(e => e.enabled) || effects.patternOverlay?.enabled) lost.add('gradient and pattern overlays');
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Layers listed bottom to top, and what could not be taken over exactly. */
export async function readPsdLayers(file: File) {
  const { readPsd } = await import('ag-psd');
  const psd = readPsd(await file.arrayBuffer(), { skipThumbnail: true });
  validateDimensions(psd.width, psd.height);
  const items: { layer: Layer; canvas?: HTMLCanvasElement }[] = [];
  const lost = new Set<string>();
  const stamp = Date.now();
  let count = 0;

  const visit = (nodes: PsdLayer[], parent?: string) => {
    for (const node of nodes) {
      const id = `psd-${count++}-${stamp}`;
      const passThrough = node.blendMode === 'pass through';
      if (node.blendMode && !passThrough && !findMode(node.blendMode)) lost.add(`the ${node.blendMode} blend mode`);
      const common: Partial<Layer> = {
        parent, visible: !node.hidden, opacity: Math.round((node.opacity ?? 1) * 100), blendMode: fromPsdMode(node.blendMode),
        clipped: node.clipping || undefined, mask: readMask(node.mask, psd.width, psd.height),
      };
      if (node.children) {
        items.push({ layer: editor.makeLayer(id, node.name || 'Group', { ...common, type: 'group', collapsed: node.opened === false }) });
        visit(node.children, id);
      } else if (node.adjustment) {
        const known = fromPsdAdjustment(node.adjustment);
        if (!known) { lost.add(`${node.adjustment.type} layers`); continue; }
        items.push({ layer: editor.makeLayer(id, node.name || 'Adjustment', {
          ...common, type: 'adjustment', adjustmentKind: known.kind, adjustments: { ...defaultAdjustments(), ...known.adjustments },
        }) });
      } else if (node.canvas) {
        if (node.text) lost.add('editable text (it is now a picture)');
        const fill = node.fillOpacity === undefined ? undefined : Math.round(node.fillOpacity * 100);
        items.push({
          layer: editor.makeLayer(id, node.name || `Layer ${count}`, { ...common, x: node.left ?? 0, y: node.top ?? 0, fill, styles: readStyles(node.effects, lost) }),
          canvas: node.canvas,
        });
      }
    }
  };
  visit(psd.children ?? []);
  // Files saved without layers carry only the flattened picture.
  if (!items.some(i => i.canvas)) {
    if (!psd.canvas) throw new Error('The PSD contains no picture');
    items.splice(0, items.length, { layer: editor.makeLayer('background', 'Background', { locked: true }), canvas: psd.canvas });
  }
  return { width: psd.width, height: psd.height, items, lost: [...lost] };
}
