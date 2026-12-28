/** PSD import and export. The library is loaded only when it is needed. */
import type { BlendMode, Layer } from '../types/editor';
import { drawLayers, makeCanvas } from '../lib/rendering/composite';
import { editor } from '../stores/editor.svelte';
import { validateDimensions } from './imageUtils';
import type { Layer as PsdLayer, BlendMode as PsdBlendMode } from 'ag-psd';

const toPsdMode = (mode: BlendMode) => mode.toLowerCase() as PsdBlendMode;
const modes: BlendMode[] = ['Normal', 'Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten', 'Color Dodge', 'Color Burn',
  'Hard Light', 'Soft Light', 'Difference', 'Exclusion', 'Hue', 'Saturation', 'Color', 'Luminosity'];
const fromPsdMode = (mode?: string) => modes.find(m => m.toLowerCase() === mode) ?? 'Normal';

export async function exportPsd(): Promise<Blob> {
  const { writePsd } = await import('ag-psd');
  const { width, height, background } = editor.canvas;
  const composite = makeCanvas(width, height);
  const ctx = composite.getContext('2d')!;
  const children: PsdLayer[] = [];
  if (background !== 'transparent') {
    const fill = makeCanvas(width, height);
    for (const c of [fill.getContext('2d')!, ctx]) { c.fillStyle = background; c.fillRect(0, 0, width, height); }
    children.push({ name: 'Background Color', canvas: fill, left: 0, top: 0 });
  }
  for (const layer of editor.layers) {
    // Adjustments, masks and styles are baked in; opacity and blend mode stay editable.
    const canvas = makeCanvas(width, height);
    drawLayers(canvas.getContext('2d')!, [{ ...layer, visible: true, opacity: 100, blendMode: 'Normal' }], editor.layerCanvases, width, height);
    children.push({
      name: layer.name, canvas, left: 0, top: 0, opacity: layer.opacity / 100, hidden: !layer.visible, blendMode: toPsdMode(layer.blendMode),
    });
  }
  drawLayers(ctx, editor.layers, editor.layerCanvases, width, height);
  return new Blob([writePsd({ width, height, children, canvas: composite })], { type: 'image/vnd.adobe.photoshop' });
}

export async function readPsdLayers(file: File) {
  const { readPsd } = await import('ag-psd');
  const psd = readPsd(await file.arrayBuffer(), { skipThumbnail: true });
  validateDimensions(psd.width, psd.height);
  const items: { layer: Layer; canvas: HTMLCanvasElement }[] = [];
  const visit = (nodes: PsdLayer[], hidden: boolean) => {
    for (const node of nodes) {
      const off = hidden || !!node.hidden;
      if (node.children) { visit(node.children, off); continue; }
      if (!node.canvas) continue;
      let mask: Layer['mask'];
      if (node.mask?.canvas) {
        const m = makeCanvas(psd.width, psd.height);
        const c = m.getContext('2d')!;
        c.fillStyle = node.mask.defaultColor ? '#ffffff' : '#000000';
        c.fillRect(0, 0, m.width, m.height);
        c.drawImage(node.mask.canvas, node.mask.left ?? 0, node.mask.top ?? 0);
        const image = c.getImageData(0, 0, m.width, m.height);
        for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = image.data[i];
        c.putImageData(image, 0, 0);
        mask = { enabled: !node.mask.disabled, canvas: m };
      }
      items.push({
        layer: editor.makeLayer(`psd-${items.length}-${Date.now()}`, node.name || `Layer ${items.length + 1}`, {
          visible: !off, opacity: Math.round((node.opacity ?? 1) * 100), blendMode: fromPsdMode(node.blendMode),
          x: node.left ?? 0, y: node.top ?? 0, mask,
        }),
        canvas: node.canvas,
      });
    }
  };
  visit(psd.children ?? [], false);
  // Files saved without layers carry only the flattened picture.
  if (items.length === 0 && psd.canvas) items.push({ layer: editor.makeLayer('background', 'Background', { locked: true }), canvas: psd.canvas });
  if (items.length === 0) throw new Error('The PSD contains no picture');
  return { width: psd.width, height: psd.height, items };
}
