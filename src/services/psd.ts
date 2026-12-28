/** PSD import and export. The library is loaded only when it is needed. */
import type { BlendMode, Layer, LayerStyles } from '../types/editor';
import { contentBounds, drawLayers, makeCanvas } from '../lib/rendering/composite';
import { blendModes } from '../lib/rendering/blend';
import { childrenOf } from '../lib/layers/layerTree';
import { defaultAdjustments, hasAdjustments, hexToRgb } from '../lib/pixels';
import { editor } from '../stores/editor.svelte';
import { validateDimensions } from './imageUtils';
import { fromPsdAdjustment, toHex, toPsdAdjustments } from './psdAdjustments';
import { readFlatPsd } from './psdFlat';
import { drawContent, drawFill, gradientStops, readMask } from './psdShapes';
import { fromPsdText, toPsdText } from './psdText';
import type { BlendMode as PsdBlendMode, Layer as PsdLayer, LayerMaskData, VectorContent } from 'ag-psd';

const BACKGROUND = 'Background Color';
const toPsdMode = (mode: BlendMode) => mode.toLowerCase() as PsdBlendMode;
const findMode = (mode?: string) => [...blendModes, 'Pass Through' as const].find(m => m.toLowerCase() === mode);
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
    const fill = layer.fill === undefined || layer.fill === 100 ? undefined : layer.fill / 100;
    const effects = writeStyles(layer.styles);
    if (layer.type === 'group') {
      return [{ ...common, mask, fillOpacity: fill, effects, opened: !layer.collapsed, children: convert(layer.id) }];
    }
    if (layer.type === 'adjustment') return toPsdAdjustments(layer.adjustments ?? defaultAdjustments()).map(adjustment => ({ ...common, mask, adjustment }));
    // Round corners become pixels; the rest stays editable.
    const canvas = makeCanvas(width, height);
    // Clipped adjustment layers do the same as our own adjustments, unless styles would change with them.
    const separate = hasAdjustments(layer.adjustments) && !layer.clipped && !effects;
    const own = separate ? toPsdAdjustments(layer.adjustments!).map((adjustment): PsdLayer => ({ name: `${layer.name} ${adjustment.type}`, clipping: true, blendMode: 'normal', opacity: 1, adjustment })) : [];
    drawLayers(canvas.getContext('2d')!, [{
      ...layer, adjustments: separate ? undefined : layer.adjustments, visible: true, opacity: 100, blendMode: 'Normal', clipped: false, parent: undefined, mask: undefined, styles: undefined, fill: undefined,
    }], editor.layerCanvases, width, height);
    const text = (hasAdjustments(layer.adjustments) && !separate) || layer.cornerRadius > 0 ? undefined : toPsdText(layer);
    return [{ ...common, mask, fillOpacity: fill, effects, text, canvas, left: 0, top: 0 }, ...own];
  });

  const children = convert();
  if (background !== 'transparent') {
    const fill = makeCanvas(width, height);
    for (const c of [fill.getContext('2d')!, ctx]) { c.fillStyle = background; c.fillRect(0, 0, width, height); }
    children.unshift({ name: BACKGROUND, canvas: fill, left: 0, top: 0 });
  }
  drawLayers(ctx, editor.layers, editor.layerCanvases, width, height);
  return new Blob([writePsd({ width, height, children, canvas: composite })], { type: 'image/vnd.adobe.photoshop' });
}

function writeStyles(styles: LayerStyles | undefined): PsdLayer['effects'] {
  if (!styles || !Object.values(styles).some(s => s?.enabled)) return undefined;
  const px = (value: number) => ({ units: 'Pixels' as const, value });
  const color = (hex: string) => { const [r, g, b] = hexToRgb(hex); return { r, g, b }; };
  const shared = { present: true, showInDialog: true, enabled: true };
  /** Photoshop gives spread as a share of the size. */
  const choke = (s: { size: number; spread: number }) => px(s.size > 0 ? Math.min(100, Math.round((s.spread / s.size) * 100)) : 0);
  const { dropShadow: ds, innerShadow: is, outerGlow: og, innerGlow: ig, colorOverlay: co, stroke: st, gradientOverlay: go, satin: sa, bevel: be } = styles;
  const out: NonNullable<PsdLayer['effects']> = {};
  if (ds?.enabled) out.dropShadow = [{ ...shared, size: px(ds.size), angle: ds.angle, distance: px(ds.distance), color: color(ds.color), blendMode: toPsdMode(ds.blendMode ?? 'Normal'), opacity: ds.opacity / 100, useGlobalLight: false, choke: choke(ds) }];
  if (is?.enabled) out.innerShadow = [{ ...shared, size: px(is.size), angle: is.angle, distance: px(is.distance), color: color(is.color), blendMode: toPsdMode(is.blendMode ?? 'Normal'), opacity: is.opacity / 100, useGlobalLight: false, choke: px(0) }];
  const glow = (g: NonNullable<typeof og>) => ({ ...shared, size: px(g.size), color: color(g.color), blendMode: toPsdMode(g.blendMode), opacity: g.opacity / 100, choke: choke(g) });
  if (og?.enabled) out.outerGlow = glow(og);
  if (ig?.enabled) out.innerGlow = { ...glow(ig), source: 'edge' };
  if (co?.enabled) out.solidFill = [{ ...shared, color: color(co.color), blendMode: toPsdMode(co.blendMode), opacity: co.opacity / 100 }];
  if (st?.enabled) out.stroke = [{ ...shared, size: px(st.size), position: st.position, fillType: 'color', color: color(st.color), blendMode: toPsdMode(st.blendMode ?? 'Normal'), opacity: (st.opacity ?? 100) / 100 }];
  if (go?.enabled) {
    out.gradientOverlay = [{
      ...shared, blendMode: toPsdMode(go.blendMode), opacity: go.opacity / 100, align: true, scale: go.scale / 100, reverse: go.reverse, type: go.style, angle: go.angle, offset: go.offset ?? { x: 0, y: 0 },
      gradient: {
        name: 'Custom', type: 'solid', smoothness: 0, colorStops: go.stops.map(s => ({ color: color(s.color), location: s.at, midpoint: 0.5 })),
        opacityStops: go.stops.map(s => ({ opacity: s.opacity, location: s.at, midpoint: 0.5 })),
      },
    }];
  }
  if (sa?.enabled) out.satin = { ...shared, size: px(sa.size), distance: px(sa.distance), angle: sa.angle, invert: sa.invert, color: color(sa.color), blendMode: toPsdMode(sa.blendMode), opacity: sa.opacity / 100 };
  if (be?.enabled) {
    out.bevel = {
      ...shared, style: be.style === 'outer' ? 'outer bevel' : be.style === 'inner' ? 'inner bevel' : 'emboss', technique: 'smooth', direction: be.direction, strength: be.depth / 100,
      size: px(be.size), soften: px(be.soften), angle: be.angle, altitude: be.altitude, useGlobalLight: false, highlightColor: color(be.highlightColor), highlightOpacity: be.highlightOpacity / 100,
      highlightBlendMode: toPsdMode(be.highlightMode ?? 'Screen'), shadowColor: color(be.shadowColor), shadowOpacity: be.shadowOpacity / 100, shadowBlendMode: toPsdMode(be.shadowMode ?? 'Multiply'),
    };
  }
  return out;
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

function readStyles(effects: PsdLayer['effects'], globalAngle: number, lost: Set<string>): LayerStyles | undefined {
  if (!effects || effects.disabled) return undefined;
  const px = (v: { value: number } | undefined, fallback = 0) => v?.value ?? fallback;
  const percent = (v: number | undefined) => Math.round((v ?? 1) * 100);
  const out: LayerStyles = {};
  const { dropShadow, innerShadow, outerGlow, innerGlow, solidFill, stroke } = effects;
  const shadow = dropShadow?.find(e => e.enabled), inner = innerShadow?.find(e => e.enabled);
  const fill = solidFill?.find(e => e.enabled), line = stroke?.find(e => e.enabled);
  if (shadow) {
    out.dropShadow = {
      enabled: true, angle: shadow.useGlobalLight ? globalAngle : shadow.angle ?? 120, distance: px(shadow.distance), size: px(shadow.size), spread: (px(shadow.choke) * px(shadow.size)) / 100,
      color: toHex(shadow.color, '#000000'), opacity: percent(shadow.opacity), blendMode: fromPsdMode(shadow.blendMode),
    };
  }
  if (inner) out.innerShadow = { enabled: true, angle: inner.useGlobalLight ? globalAngle : inner.angle ?? 120, distance: px(inner.distance), size: px(inner.size), color: toHex(inner.color, '#000000'), opacity: percent(inner.opacity), blendMode: fromPsdMode(inner.blendMode) };
  const glow = (g: NonNullable<typeof outerGlow>) => ({
    enabled: true, size: px(g.size), spread: (px(g.choke) * px(g.size)) / 100, color: toHex(g.color, '#ffffff'), opacity: percent(g.opacity), blendMode: fromPsdMode(g.blendMode),
  });
  if (outerGlow?.enabled) out.outerGlow = glow(outerGlow);
  if (innerGlow?.enabled) out.innerGlow = glow(innerGlow);
  if (fill) out.colorOverlay = { enabled: true, color: toHex(fill.color, '#000000'), blendMode: fromPsdMode(fill.blendMode), opacity: percent(fill.opacity) };
  if (line?.fillType === 'color' || (line && !line.fillType)) out.stroke = { enabled: true, size: px(line.size, 1), color: toHex(line.color, '#000000'), position: line.position ?? 'outside', opacity: percent(line.opacity), blendMode: fromPsdMode(line.blendMode) };
  else if (line) lost.add('gradient and pattern strokes');
  const gradient = effects.gradientOverlay?.find(e => e.enabled);
  if (gradient?.gradient?.type === 'solid' && gradient.type !== 'shape burst') {
    out.gradientOverlay = {
      enabled: true, stops: gradientStops({ ...gradient.gradient, interpolationMethod: gradient.interpolationMethod }), style: gradient.type ?? 'linear', angle: gradient.angle ?? 90,
      scale: (gradient.scale ?? 1) * 100, reverse: !!gradient.reverse, opacity: percent(gradient.opacity), blendMode: fromPsdMode(gradient.blendMode), offset: gradient.offset,
    };
  } else if (gradient) lost.add('noise and shape burst gradients');
  const { satin, bevel } = effects;
  if (satin?.enabled) {
    out.satin = {
      enabled: true, angle: satin.angle ?? 19, distance: px(satin.distance, 11), size: px(satin.size, 14), invert: satin.invert !== false,
      color: toHex(satin.color, '#000000'), opacity: percent(satin.opacity), blendMode: fromPsdMode(satin.blendMode),
    };
  }
  if (bevel?.enabled) {
    out.bevel = {
      enabled: true, style: bevel.style === 'outer bevel' ? 'outer' : bevel.style === 'inner bevel' ? 'inner' : 'emboss', direction: bevel.direction ?? 'up',
      depth: percent(bevel.strength), size: px(bevel.size, 7), soften: px(bevel.soften), angle: bevel.useGlobalLight ? globalAngle : bevel.angle ?? 120, altitude: bevel.altitude ?? 30,
      highlightColor: toHex(bevel.highlightColor, '#ffffff'), highlightOpacity: percent(bevel.highlightOpacity), highlightMode: fromPsdMode(bevel.highlightBlendMode),
      shadowColor: toHex(bevel.shadowColor, '#000000'), shadowOpacity: percent(bevel.shadowOpacity), shadowMode: fromPsdMode(bevel.shadowBlendMode),
    };
    if (bevel.useTexture || bevel.useShape || (bevel.technique && bevel.technique !== 'smooth')) lost.add('bevel contour, texture and chisel');
  }
  if ([dropShadow, innerShadow, solidFill, stroke].some(list => (list?.filter(e => e.enabled).length ?? 0) > 1)) lost.add('repeated layer styles');
  if ([outerGlow, innerGlow].some(g => g?.enabled && g.gradient)) lost.add('gradient glows');
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The colour of a canvas that is opaque and has only one. */
function singleColor(canvas: HTMLCanvasElement): string | null {
  const d = new Uint32Array(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
  if (d[0] >>> 24 !== 255 || !d.every(v => v === d[0])) return null;
  return '#' + [d[0] & 255, (d[0] >> 8) & 255, (d[0] >> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('');
}

/** Modes in which Photoshop treats Fill differently from Opacity. */
const OWN_FILL = /^(color burn|linear burn|color dodge|linear dodge|vivid light|linear light|hard mix|difference)$/;

/** Layers listed bottom to top, and what could not be taken over exactly. */
export async function readPsdLayers(file: File) {
  const buffer = await file.arrayBuffer();
  const flat = readFlatPsd(buffer);
  if (flat) {
    return {
      background: 'transparent', width: flat.canvas.width, height: flat.canvas.height, lost: [`the separate layers (${flat.mode} files open as one picture in RGB)`],
      items: [{ layer: editor.makeLayer('background', 'Background', { locked: true }), canvas: flat.canvas }],
    };
  }
  const { readPsd } = await import('ag-psd');
  const psd = readPsd(buffer, { skipThumbnail: true });
  const { width, height } = psd;
  validateDimensions(width, height);
  const items: { layer: Layer; canvas?: HTMLCanvasElement }[] = [];
  const lost = new Set<string>();
  const stamp = Date.now();
  const patterns = psd.patterns ?? [];
  const globalAngle = psd.imageResources?.globalAngle ?? 120;
  const gray = psd.colorMode === 1;
  let count = 0;
  if (psd.colorMode === 4) lost.add('CMYK inks (the colors are now RGB)');

  const visit = (nodes: PsdLayer[], parent?: string) => {
    for (const [index, node] of nodes.entries()) {
      const id = `psd-${count++}-${stamp}`;
      const fill = node.fillOpacity === undefined || node.fillOpacity >= 0.999 ? undefined : Math.round(node.fillOpacity * 100);
      if (node.blendMode && !findMode(node.blendMode)) lost.add(`the ${node.blendMode} blend mode`);
      if (node.knockout) lost.add('knockout');
      if (nodes[index + 1]?.clipping && node.blendClippendElements === false) lost.add('clipped layers that blend on their own');
      if (fill !== undefined && fill < 100 && node.blendMode && OWN_FILL.test(node.blendMode)) lost.add(`the exact look of Fill with ${node.blendMode}`);
      if (node.blendInteriorElements && node.effects && !node.effects.disabled) lost.add('interior effects blended as a group');
      const ranges = node.blendingRanges;
      const limited = (r: number[]) => r.some((v, i) => v !== (i < 2 ? 0 : 255));
      if (ranges && [ranges.compositeGrayBlendSource, ranges.compositeGraphBlendDestinationRange, ...ranges.ranges.flatMap(r => [r.sourceRange, r.destRange])].some(limited)) lost.add('Blend If');
      const common: Partial<Layer> = {
        parent, visible: !node.hidden, opacity: Math.round((node.opacity ?? 1) * 100), blendMode: fromPsdMode(node.blendMode),
        clipped: node.clipping || undefined, mask: readMask(node, width, height), fill,
      };
      if (node.children) {
        const { artboard } = node;
        const group = editor.makeLayer(id, node.name || 'Group', { ...common, type: 'group', collapsed: node.opened === false, styles: readStyles(node.effects, globalAngle, lost) });
        // 1 is white, 2 black, 3 transparent, 4 another colour.
        if (artboard && artboard.backgroundType !== 3) {
          const { left, top, right, bottom } = artboard.rect;
          const board = makeCanvas(width, height), ctx = board.getContext('2d')!;
          ctx.fillStyle = artboard.backgroundType === 2 ? '#000000' : artboard.backgroundType === 4 ? toHex(artboard.color, '#ffffff') : '#ffffff';
          ctx.fillRect(left, top, right - left, bottom - top);
          items.push({ layer: editor.makeLayer(`${id}-board`, 'Artboard Background', { parent: id }), canvas: board });
        }
        items.push({ layer: group });
        visit(node.children, id);
        continue;
      }
      if (node.adjustment) {
        let { adjustment } = node;
        // Grey pictures have no composite channel, so their settings come second.
        if (gray && (adjustment.type === 'levels' || adjustment.type === 'curves') && adjustment.channels?.[1]) {
          adjustment = { ...adjustment, channels: [adjustment.channels[1]] as never };
        }
        const known = fromPsdAdjustment(adjustment);
        if (!known) { lost.add(`${adjustment.type} layers`); continue; }
        items.push({ layer: editor.makeLayer(id, node.name || 'Adjustment', {
          ...common, type: 'adjustment', adjustmentKind: known.kind, adjustments: { ...defaultAdjustments(), ...known.adjustments },
        }) });
        continue;
      }
      let canvas = node.canvas, x = node.left ?? 0, y = node.top ?? 0;
      if (node.vectorFill) {
        const drawn = drawFill(node, width, height, patterns, lost);
        if (drawn) { canvas = drawn; x = 0; y = 0; }
      }
      if (!canvas) { canvas = makeCanvas(width, height); x = 0; y = 0; }
      if (node.placedLayer) lost.add('smart objects (they are now pictures)');
      const text = node.text && fromPsdText(node.text, x, y);
      if (node.text && !text) lost.add('editing of warped, vertical or curved text');
      if (text?.mixed) lost.add('several styles in one text (they disappear when you edit it)');
      const styles = readStyles(node.effects, globalAngle, lost);
      items.push({ layer: editor.makeLayer(id, node.name || `Layer ${count}`, { ...common, x, y, styles, text: text?.data }), canvas });
      visitOverlays(node, id, canvas, x, y, !!nodes[index + 1]?.clipping || !!styles || (fill ?? 100) < 100 || common.blendMode !== 'Normal', parent);
    }
  };
  /** Pattern overlays become clipped layers, which look the same. */
  const visitOverlays = (node: PsdLayer, id: string, canvas: HTMLCanvasElement, x: number, y: number, crowded: boolean, parent?: string) => {
    if (!node.effects || node.effects.disabled) return;
    const { patternOverlay } = node.effects;
    const found: { name: string; content: VectorContent; mode?: string; opacity?: number }[] = [];
    if (patternOverlay?.enabled && patternOverlay.pattern) {
      const { pattern, scale, angle, phase, align } = patternOverlay;
      found.push({ name: 'Pattern Overlay', content: { ...pattern, type: 'pattern', scale, angle, phase, align }, mode: patternOverlay.blendMode, opacity: patternOverlay.opacity });
    }
    if (found.length === 0) return;
    if (crowded || node.clipping) { lost.add('some pattern overlays'); return; }
    const b = contentBounds(canvas);
    if (!b) return;
    found.forEach((o, i) => {
      const drawn = drawContent(o.content, width, height, { ...b, x: b.x + x, y: b.y + y }, patterns, lost);
      if (drawn) items.push({ layer: editor.makeLayer(`${id}-overlay-${i}`, o.name, {
        parent, clipped: true, visible: !node.hidden, blendMode: fromPsdMode(o.mode), opacity: Math.round((o.opacity ?? 1) * 100),
      }), canvas: drawn });
    });
  };
  visit(psd.children ?? []);
  // Our own files keep the document's colour as the lowest layer.
  let background = 'transparent';
  const lowest = items[0];
  if (items.length > 1 && lowest.layer.name === BACKGROUND && lowest.canvas?.width === width && lowest.canvas.height === height && !lowest.layer.clipped && items[1].layer.clipped !== true) {
    const color = singleColor(lowest.canvas);
    if (color) { background = color; items.shift(); }
  }
  // Files saved without layers carry only the flattened picture.
  if (!psd.children?.length) {
    if (!psd.canvas) throw new Error('The PSD contains no picture');
    items.splice(0, items.length, { layer: editor.makeLayer('background', 'Background', { locked: true }), canvas: psd.canvas });
  } else if (items.length === 0) {
    items.push({ layer: editor.makeLayer('background', 'Background'), canvas: psd.canvas ?? makeCanvas(width, height) });
  }
  return { width, height, background, items, lost: [...lost] };
}
