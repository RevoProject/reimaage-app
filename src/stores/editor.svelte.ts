import type {
  Adjustments, BlendMode, Bounds, CanvasState, HistoryEntry, Layer, LayerStyles, ProjectData, SavedPath, SelectionState, TextData, ToolId,
} from '../types/editor';
import { clamp } from '../lib/utils';
import { defaultAdjustments } from '../lib/pixels';
import { sampleLayers } from '../data/sampleLayers';
import { ancestorsOf, arrange, childrenOf, isShown, outermost, panelRows, place, withContents } from '../lib/layers/layerTree';
import { renderText, textMatrix } from '../lib/text';
import {
  blurredShape, cloneCanvas, contentBounds, dilate, drawLayers, erode, inverted, makeCanvas, shiftMask, touchCanvas, transformed,
  type LayerPreview,
} from '../lib/rendering/composite';
import { loadImageFromUrl, validateDimensions } from '../services/imageUtils';
import { clearRecoveryData, saveRecoveryData } from '../lib/persistence/projectRecovery';
import { ui } from './ui.svelte';

const MAX_HISTORY = 40;
const HISTORY_BUDGET = 256 * 1024 * 1024;
const ZOOM_STEPS = [1, 2, 3, 5, 8, 12, 16, 25, 33, 50, 67, 100, 150, 200, 300, 400, 500, 600, 800, 1200, 1600, 2400, 3200];
const NO_SELECTION: SelectionState = { type: null, mask: null, bounds: null, points: [] };

type SelectionMode = 'replace' | 'add' | 'subtract' | 'intersect';

const canvasBytes = (c: HTMLCanvasElement) => c.width * c.height * 4;
const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function makeLayer(id: string, name: string, extra: Partial<Layer> = {}): Layer {
  return {
    id, name, visible: true, locked: false, opacity: 100, blendMode: 'Normal', type: 'image', cornerRadius: 0, x: 0, y: 0, ...extra,
  };
}

/** Name a text layer gets as long as nobody renames it. */
const textName = (content: string) => content.trim().split('\n')[0].slice(0, 24) || 'Text';

/** Older files store masks as black and white pictures, newer ones as alpha. Both become alpha. */
async function decodeMask(url: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(await loadImageFromUrl(url), 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = (d[i + 3] * (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])) / 255;
    d[i] = d[i + 1] = d[i + 2] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return c;
}

function createEditorState() {
  let activeTool = $state<ToolId>('move');
  // Raw state: these values are always replaced as a whole, never changed in place.
  let layers = $state.raw<Layer[]>(sampleLayers);
  let layerCanvases = $state.raw<Map<string, HTMLCanvasElement>>(new Map([['background', makeCanvas(1280, 720)]]));
  let activeLayerId = $state('background');
  /** Layers picked together with Ctrl or Shift. Counts only while the active layer is one of them. */
  let selectedLayerIds = $state.raw<string[]>([]);
  let canvas = $state.raw<CanvasState>({
    zoom: 33.3, panX: 0, panY: 0, fitToScreen: true, width: 1280, height: 720, background: '#ffffff',
  });
  let showTransformControls = $state(true);
  let autoSelect = $state(true);
  let projectName = $state('Untitled');
  /** File type that Save writes. */
  let projectFormat = $state<'psd' | 'reevimg'>('psd');
  let projectModified = $state(false);
  let undoStack = $state.raw<HistoryEntry[]>([]);
  let redoStack = $state.raw<HistoryEntry[]>([]);
  let mainCanvas = $state.raw<HTMLCanvasElement | null>(null);
  /** Goes up whenever the visible result has settled; thumbnails and the histogram follow it. */
  let contentVersion = $state(0);
  let fgColor = $state('#FFFFFF');
  let bgColor = $state('#000000');
  let cropActive = $state(false);
  let cropRect = $state.raw({ x: 0, y: 0, w: 0, h: 0 });
  let selection = $state.raw<SelectionState>(NO_SELECTION);
  let selectionMode = $state<SelectionMode>('replace');
  /** Mode held with Shift or Alt during one gesture. */
  let heldSelectionMode: SelectionMode | null = null;
  let paths = $state.raw<SavedPath[]>([]);
  let cloneSource = $state.raw<{ x: number; y: number } | null>(null);
  let clipboard = $state.raw<{ canvas: HTMLCanvasElement; x: number; y: number } | null>(null);
  let editingMaskLayerId = $state<string | null>(null);
  let maskEditMode = $state<'reveal' | 'hide'>('reveal');
  let layerPreview = $state.raw<LayerPreview | null>(null);
  /** Text layer replaced by the editing field while its text is being changed. */
  let hiddenLayerId = $state<string | null>(null);
  /** Text layer whose editing field should open. */
  let textRequest = $state<string | null>(null);
  let loadedFonts = $state<string[]>([]);
  let toolOptions = $state<Record<string, any>>({
    text: { fontFamily: 'Inter', fontSize: 32, fontWeight: '400', color: '#ffffff', strokeColor: '#000000', strokeWidth: 0, italic: false, underline: false, vertical: false },
    lasso: { style: 'freehand' },
    clone: { aligned: true },
    'magic-wand': { tolerance: 32, contiguous: true, sampleAll: true },
    bucket: { tolerance: 32, contiguous: true, sampleAll: true, opacity: 100 },
    gradient: { type: 'linear', fill: 'fg-bg', opacity: 100 },
    shape: { fill: '#ffffff', stroke: '#000000', strokeWidth: 0, shapeType: 'rectangle' },
    brush: { size: 32, opacity: 100, flow: 80, hardness: 60 },
    eraser: { size: 32, opacity: 100, hardness: 60 },
    crop: { lockAspect: false, aspectW: 0, aspectH: 0 },
    marquee: { style: 'rectangle' },
  });

  const findLayer = (id: string) => layers.find(l => l.id === id);
  const patchLayer = (id: string, patch: Partial<Layer>) => {
    layers = layers.map(l => (l.id === id ? { ...l, ...patch } : l));
  };
  const putCanvas = (id: string, c: HTMLCanvasElement) => {
    layerCanvases = new Map(layerCanvases).set(id, c);
  };

  /** The selected layers, without those that are selected through their group anyway. */
  const selectedLayers = () => outermost(layers, selectedLayerIds.includes(activeLayerId) ? selectedLayerIds : [activeLayerId]);
  /** Everything an operation such as moving applies to. */
  const targetIds = () => withContents(layers, selectedLayers().map(l => l.id)).map(l => l.id);

  // --- History -------------------------------------------------------------

  /** Remembers the current state. Cheap: canvases are shared until somebody edits them. */
  function captureState(label: string, key?: string): HistoryEntry {
    return {
      label, key, time: Date.now(), layers, width: canvas.width, height: canvas.height, background: canvas.background,
      activeLayerId, canvases: layerCanvases, paths,
    };
  }

  function restoreState(entry: HistoryEntry) {
    const resized = entry.width !== canvas.width || entry.height !== canvas.height;
    layers = entry.layers;
    layerCanvases = entry.canvases;
    paths = entry.paths;
    activeLayerId = entry.activeLayerId;
    canvas = { ...canvas, width: entry.width, height: entry.height, background: entry.background };
    if (resized) selection = NO_SELECTION;
    if (!findLayer(editingMaskLayerId ?? '')?.mask) editingMaskLayerId = null;
    layerPreview = null;
    hiddenLayerId = null;
    contentVersion++;
  }

  /** Oldest steps go first once the pixels kept only for undo exceed the memory budget. */
  function trimHistory(stack: HistoryEntry[]): HistoryEntry[] {
    const seen = new Set<HTMLCanvasElement>(layerCanvases.values());
    let bytes = 0;
    let keep = 0;
    for (let i = stack.length - 1; i >= 0 && keep < MAX_HISTORY; i--, keep++) {
      const used = [...stack[i].canvases.values(), ...stack[i].layers.flatMap(l => l.mask?.canvas ?? [])];
      for (const c of used) {
        if (seen.has(c)) continue;
        seen.add(c);
        bytes += canvasBytes(c);
      }
      if (bytes > HISTORY_BUDGET && keep > 0) break;
    }
    return stack.slice(stack.length - keep);
  }

  /** Makes a previously captured state the target of the next undo. Call it after the change is complete. */
  function commitHistory(before: HistoryEntry) {
    const last = undoStack[undoStack.length - 1];
    const merge = before.key && last?.key === before.key && redoStack.length === 0 && Date.now() - last.time < 1000;
    if (merge) last.time = Date.now();
    else undoStack = trimHistory([...undoStack, before]);
    redoStack = [];
    projectModified = true;
    contentVersion++;
    scheduleRecovery();
  }

  /** Call right before changing the document. */
  function pushHistory(label = 'Edit', key?: string) {
    commitHistory(captureState(label, key));
  }

  let recoveryTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleRecovery() {
    clearTimeout(recoveryTimer);
    recoveryTimer = setTimeout(async () => {
      if (!projectModified) return;
      await saveRecoveryData(JSON.stringify(getProjectData()));
    }, 3000);
  }

  function undo() {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    redoStack = [...redoStack, { ...captureState(prev.label) }];
    undoStack = undoStack.slice(0, -1);
    restoreState(prev);
    projectModified = true;
    scheduleRecovery();
  }

  function redo() {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    undoStack = [...undoStack, { ...captureState(next.label) }];
    redoStack = redoStack.slice(0, -1);
    restoreState(next);
    projectModified = true;
    scheduleRecovery();
  }

  function resetDocumentState() {
    undoStack = [];
    redoStack = [];
    selection = NO_SELECTION;
    paths = [];
    cropActive = false;
    cloneSource = null;
    editingMaskLayerId = null;
    layerPreview = null;
    hiddenLayerId = null;
    projectModified = false;
    clearTimeout(recoveryTimer);
    clearRecoveryData();
    contentVersion++;
  }

  // --- Pixels --------------------------------------------------------------

  /**
   * Gives the layer a private copy of its pixels, large enough to cover the whole document,
   * so the version kept in the history stays untouched.
   */
  function editablePixels(id: string) {
    const layer = findLayer(id);
    if (!layer) return null;
    const src = layerCanvases.get(id) ?? makeCanvas(canvas.width, canvas.height);
    const left = Math.min(0, layer.x), top = Math.min(0, layer.y);
    const right = Math.max(canvas.width, layer.x + src.width), bottom = Math.max(canvas.height, layer.y + src.height);
    const copy = () => {
      const c = makeCanvas(right - left, bottom - top);
      c.getContext('2d')!.drawImage(src, layer.x - left, layer.y - top);
      return c;
    };
    const target = copy();
    putCanvas(id, target);
    if (left !== layer.x || top !== layer.y) patchLayer(id, { x: left, y: top });
    return { target, base: copy(), offsetX: left, offsetY: top };
  }

  /** Active layer if it can be drawn on; explains why when it cannot. */
  function paintableLayer(): Layer | null {
    const layer = findLayer(activeLayerId);
    if (!layer) return null;
    const problem = !isShown(layers, layer) ? 'This layer is hidden. Show it to edit it.'
      : layer.type === 'group' ? 'Select a layer inside the group to edit it.'
      : layer.type === 'adjustment' ? 'An adjustment layer has no pixels. Select another layer, or edit its mask.'
      : layer.text ? 'This is a text layer. Use Layer › Rasterize Layer to paint on it.' : null;
    if (problem) { ui.notify(problem, 'info'); return null; }
    return layer;
  }

  function editActivePixels(label: string, draw: (ctx: CanvasRenderingContext2D, offsetX: number, offsetY: number) => void): boolean {
    if (!paintableLayer()) return false;
    const before = captureState(label);
    const edit = editablePixels(activeLayerId);
    if (!edit) return false;
    draw(edit.target.getContext('2d')!, edit.offsetX, edit.offsetY);
    touchCanvas(edit.target);
    commitHistory(before);
    return true;
  }

  /** Puts the layer above the active one, or on top inside the active group. */
  function insertLayer(layer: Layer, c: HTMLCanvasElement | null, label: string | null) {
    if (label) pushHistory(label);
    if (c) putCanvas(layer.id, c);
    const active = findLayer(activeLayerId);
    const inside = active?.type === 'group' && !active.collapsed;
    const parent = inside ? active.id : active?.parent;
    const siblings = childrenOf(layers, parent);
    const at = inside ? siblings.length : siblings.findIndex(l => l.id === activeLayerId) + 1;
    // Between a layer and those clipped to it, the new one joins them.
    layers = place([...layers, { ...layer, clipped: siblings[at]?.clipped }], layer.id, parent, at);
    activeLayerId = layer.id;
    editingMaskLayerId = null;
  }

  /**
   * Places layers, together with their masks, relative to where they were in the given state.
   * Makes no history step; the caller commits one.
   */
  function moveLayersFrom(before: HistoryEntry, ids: string[], dx: number, dy: number) {
    dx = Math.round(dx);
    dy = Math.round(dy);
    const old = new Map(before.layers.map(l => [l.id, l]));
    layers = layers.map(l => {
      const from = old.get(l.id);
      if (!from || !ids.includes(l.id)) return l;
      return {
        ...l, x: from.x + dx, y: from.y + dy,
        mask: from.mask?.canvas ? { ...from.mask, canvas: shiftMask(from.mask.canvas, dx, dy) } : from.mask,
      };
    });
  }

  /** Explains why locked layers stay as they are. */
  function lockedNotice(ids: string[]): boolean {
    const locked = layers.find(l => ids.includes(l.id) && (l.locked || ancestorsOf(layers, l).some(a => a.locked)));
    if (!locked) return false;
    ui.notify(ids.length > 1 ? `"${locked.name}" is locked. Click its lock icon to unlock it.` : 'This layer is locked. Click its lock icon to unlock it.', 'info');
    return true;
  }

  /** One picture of a group or of other layers taken together. */
  function mergedCanvas(list: Layer[]): HTMLCanvasElement {
    const c = makeCanvas(canvas.width, canvas.height);
    drawLayers(c.getContext('2d')!, list, layerCanvases, canvas.width, canvas.height);
    return c;
  }

  /** Replaces a layer, with everything inside it, by a plain picture. */
  function replaceWithPixels(id: string, layer: Layer, c: HTMLCanvasElement, alsoRemove: string[] = []) {
    const gone = new Set([...withContents(layers, [id]).map(l => l.id), ...alsoRemove]);
    layers = layers.flatMap(l => (l.id === id ? [layer] : gone.has(l.id) ? [] : [l]));
    const next = new Map([...layerCanvases].filter(([key]) => !gone.has(key)));
    layerCanvases = next.set(layer.id, c);
    activeLayerId = layer.id;
    editingMaskLayerId = null;
  }

  // --- Whole document geometry ----------------------------------------------

  /** Redraws every layer, mask and saved path through one transformation into a document of the new size. */
  function mapDocument(label: string, width: number, height: number, transform: (ctx: CanvasRenderingContext2D) => void) {
    validateDimensions(width, height);
    pushHistory(label);
    const map = (src: HTMLCanvasElement, x: number, y: number) => {
      const c = makeCanvas(width, height);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      transform(ctx);
      ctx.drawImage(src, x, y);
      return c;
    };
    const probe = makeCanvas(1, 1).getContext('2d')!;
    transform(probe);
    const matrix = probe.getTransform();
    const next = new Map<string, HTMLCanvasElement>();
    const placed = new Map<string, Partial<Layer>>();
    for (const l of layers) {
      const src = layerCanvases.get(l.id);
      if (!src) continue;
      // Text is drawn again, so it stays sharp and editable.
      const drawn = l.text && renderText(l.text, matrix.multiply(textMatrix(l, l.text)));
      next.set(l.id, drawn ? drawn.canvas : map(src, l.x, l.y));
      if (drawn) placed.set(l.id, { x: drawn.x, y: drawn.y, text: drawn.text });
    }
    layerCanvases = next;
    layers = layers.map(l => ({ ...l, x: 0, y: 0, ...placed.get(l.id), mask: l.mask?.canvas ? { ...l.mask, canvas: map(l.mask.canvas, 0, 0) } : l.mask }));
    paths = paths.map(p => ({ ...p, mask: map(p.mask, 0, 0) }));
    canvas = { ...canvas, width, height };
    selection = NO_SELECTION;
    cropActive = false;
    cloneSource = null;
    contentVersion++;
  }

  // --- Selection -------------------------------------------------------------

  function setMaskSelection(mask: HTMLCanvasElement) {
    const bounds = contentBounds(mask);
    selection = bounds ? { type: 'mask', mask, bounds, points: [] } : NO_SELECTION;
  }

  function applySelection(type: Exclude<SelectionState['type'], null>, mask: HTMLCanvasElement, points: { x: number; y: number }[] = []) {
    const current = selection.mask;
    const mode = heldSelectionMode ?? selectionMode;
    if (mode === 'replace' || !current) {
      if (mode === 'subtract' || mode === 'intersect') return;
      const bounds = contentBounds(mask);
      selection = bounds ? { type, mask, bounds, points } : NO_SELECTION;
      return;
    }
    const c = cloneCanvas(current);
    const ctx = c.getContext('2d')!;
    ctx.globalCompositeOperation = mode === 'add' ? 'source-over' : mode === 'subtract' ? 'destination-out' : 'destination-in';
    ctx.drawImage(mask, 0, 0);
    setMaskSelection(c);
  }

  function shapeMask(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    const c = makeCanvas(canvas.width, canvas.height);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    draw(ctx);
    ctx.fill();
    return c;
  }

  function changeSelection(change: (mask: HTMLCanvasElement) => HTMLCanvasElement) {
    if (!selection.mask) { ui.notify('Select an area first.', 'info'); return; }
    setMaskSelection(change(selection.mask));
  }

  // --- Masks -----------------------------------------------------------------

  function setMask(label: string, make: () => HTMLCanvasElement) {
    if (!findLayer(activeLayerId)) return;
    const c = make();
    pushHistory(label);
    patchLayer(activeLayerId, { mask: { enabled: true, canvas: c } });
  }

  function fullMask(): HTMLCanvasElement {
    return shapeMask(ctx => ctx.rect(0, 0, canvas.width, canvas.height));
  }

  // --- Project ---------------------------------------------------------------

  function getProjectData(): ProjectData {
    const layerPixelData: Record<string, string> = {};
    for (const l of layers) {
      const c = layerCanvases.get(l.id);
      if (c) layerPixelData[l.id] = c.toDataURL('image/png');
    }
    const now = new Date().toISOString();
    return {
      metadata: { name: projectName, version: '1.3', format: projectFormat, created: now, modified: now },
      canvas: { width: canvas.width, height: canvas.height, background: canvas.background },
      layers: layers.map(l => ({
        ...l, mask: l.mask?.canvas ? { enabled: l.mask.enabled, imageData: l.mask.canvas.toDataURL('image/png') } : undefined,
      })),
      layerPixelData,
      paths: paths.map(p => ({ id: p.id, name: p.name, imageData: p.mask.toDataURL('image/png') })),
    };
  }

  /** Smallest rectangle around the visible pixels of the given layers and their contents. */
  function contentRect(...ids: string[]): Bounds | null {
    let box: Bounds | null = null;
    for (const l of withContents(layers, ids)) {
      const c = layerCanvases.get(l.id);
      const b = c && contentBounds(c);
      if (!b) continue;
      const x = b.x + l.x, y = b.y + l.y;
      if (!box) { box = { x, y, width: b.width, height: b.height }; continue; }
      const left = Math.min(box.x, x), top = Math.min(box.y, y);
      box = {
        x: left, y: top, width: Math.max(box.x + box.width, x + b.width) - left, height: Math.max(box.y + box.height, y + b.height) - top,
      };
    }
    return box;
  }

  return {
    get activeTool() { return activeTool; },
    set activeTool(v: ToolId) { activeTool = v; },
    get layers() { return layers; },
    set layers(v: Layer[]) { layers = v; },
    get activeLayerId() { return activeLayerId; },
    set activeLayerId(v: string) { activeLayerId = v; },
    get selectedIds() { return selectedLayers().map(l => l.id); },
    get targetIds() { return targetIds(); },
    get layerRows() { return panelRows(layers); },
    isShown(layer: Layer) { return isShown(layers, layer); },
    get activeLayer() { return findLayer(activeLayerId); },
    get canvas() { return canvas; },
    set canvas(v: CanvasState) { canvas = v; },
    get showTransformControls() { return showTransformControls; },
    set showTransformControls(v: boolean) { showTransformControls = v; },
    get autoSelect() { return autoSelect; },
    set autoSelect(v: boolean) { autoSelect = v; },
    get projectName() { return projectName; },
    set projectName(v: string) { projectName = v; },
    get projectFormat() { return projectFormat; },
    set projectFormat(v: 'psd' | 'reevimg') { projectFormat = v; },
    get projectModified() { return projectModified; },
    set projectModified(v: boolean) { projectModified = v; },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    get mainCanvas() { return mainCanvas; },
    set mainCanvas(v: HTMLCanvasElement | null) { mainCanvas = v; },
    get contentVersion() { return contentVersion; },
    /** For pixels that change after their history step was made. */
    contentChanged() { contentVersion++; },
    /** False when the last copy may be older than what other programs have put on the clipboard. */
    clipboardFresh: false,
    get fgColor() { return fgColor; },
    set fgColor(v: string) { fgColor = v; },
    get bgColor() { return bgColor; },
    set bgColor(v: string) { bgColor = v; },
    get cropActive() { return cropActive; },
    set cropActive(v: boolean) { cropActive = v; },
    get cropRect() { return cropRect; },
    set cropRect(v: { x: number; y: number; w: number; h: number }) { cropRect = v; },
    get selection() { return selection; },
    get selectionMode() { return selectionMode; },
    set selectionMode(v: SelectionMode) { selectionMode = v; },
    get effectiveSelectionMode() { return heldSelectionMode ?? selectionMode; },
    holdSelectionMode(v: SelectionMode | null) { heldSelectionMode = v; },
    get paths() { return paths; },
    get editingMaskLayerId() { return editingMaskLayerId; },
    get maskEditMode() { return maskEditMode; },
    set maskEditMode(v: 'reveal' | 'hide') { maskEditMode = v; },
    get layerCanvases() { return layerCanvases; },
    get layerPreview() { return layerPreview; },
    set layerPreview(v: LayerPreview | null) { layerPreview = v; },
    get textRequest() { return textRequest; },
    set textRequest(v: string | null) { textRequest = v; },
    get hiddenLayerId() { return hiddenLayerId; },
    set hiddenLayerId(v: string | null) { hiddenLayerId = v; },
    get cloneSource() { return cloneSource; },
    set cloneSource(v: { x: number; y: number } | null) { cloneSource = v; },
    get toolOptions() { return toolOptions; },
    set toolOptions(v: Record<string, any>) { toolOptions = v; },
    get loadedFonts() { return loadedFonts; },
    set loadedFonts(v: string[]) { loadedFonts = v; },

    // Blend mode and opacity controls always describe the active layer.
    get contextBlendMode() { return findLayer(activeLayerId)?.blendMode ?? 'Normal'; },
    set contextBlendMode(v: BlendMode) {
      if (v === findLayer(activeLayerId)?.blendMode) return;
      pushHistory('Blend Mode');
      patchLayer(activeLayerId, { blendMode: v });
    },
    get contextOpacity() { return findLayer(activeLayerId)?.opacity ?? 100; },
    set contextOpacity(v: number) {
      pushHistory('Opacity', `opacity:${activeLayerId}`);
      patchLayer(activeLayerId, { opacity: clamp(v, 0, 100) });
    },
    get contextFill() { return findLayer(activeLayerId)?.fill ?? 100; },
    set contextFill(v: number) {
      pushHistory('Fill', `fill:${activeLayerId}`);
      patchLayer(activeLayerId, { fill: clamp(v, 0, 100) });
    },

    updateToolOption(tool: string, key: string, value: any) {
      toolOptions = { ...toolOptions, [tool]: { ...toolOptions[tool], [key]: value } };
    },
    addLoadedFont(fontName: string) {
      if (!loadedFonts.includes(fontName)) loadedFonts = [...loadedFonts, fontName];
    },
    setActiveTool(tool: ToolId) {
      activeTool = tool;
      if (tool !== 'crop') cropActive = false;
    },
    updateBrushSize(size: number) { this.updateToolOption('brush', 'size', clamp(size, 1, 500)); },
    updateBrushOpacity(opacity: number) { this.updateToolOption('brush', 'opacity', clamp(opacity, 0, 100)); },
    updateBrushFlow(flow: number) { this.updateToolOption('brush', 'flow', clamp(flow, 0, 100)); },
    updateBrushHardness(hardness: number) { this.updateToolOption('brush', 'hardness', clamp(hardness, 0, 100)); },

    // --- History
    pushHistory, captureState, commitHistory, restoreState, undo, redo,
    get historyLabels() { return [...undoStack, ...[...redoStack].reverse()].map(e => e.label); },
    get historyIndex() { return undoStack.length; },
    get historyTotal() { return undoStack.length + redoStack.length; },
    /** Moves to the state after the given number of steps; 0 is the oldest state still remembered. */
    jumpToHistory(steps: number) {
      while (undoStack.length > steps && undoStack.length > 0) undo();
      while (undoStack.length < steps && redoStack.length > 0) redo();
    },

    // --- View
    setZoom(zoom: number) { canvas = { ...canvas, zoom: clamp(zoom, 1, 3200), fitToScreen: false }; },
    /** Zooms so that the point (measured from the centre of the view) stays where it is. */
    zoomAt(zoom: number, dx: number, dy: number) {
      const next = clamp(zoom, 1, 3200);
      const k = next / canvas.zoom;
      canvas = { ...canvas, zoom: next, fitToScreen: false, panX: dx - (dx - canvas.panX) * k, panY: dy - (dy - canvas.panY) * k };
    },
    fitToScreen() { canvas = { ...canvas, fitToScreen: true, panX: 0, panY: 0 }; },
    nextZoom(direction: 1 | -1) {
      return direction > 0
        ? ZOOM_STEPS.find(s => s > canvas.zoom + 0.01) ?? 3200
        : [...ZOOM_STEPS].reverse().find(s => s < canvas.zoom - 0.01) ?? 1;
    },
    zoomIn() { this.zoomAt(this.nextZoom(1), 0, 0); },
    zoomOut() { this.zoomAt(this.nextZoom(-1), 0, 0); },
    setZoomPreset(preset: number) { this.zoomAt(preset, 0, 0); },

    // --- Layer pixels
    getLayerCanvas(layerId: string) { return layerCanvases.get(layerId); },
    editablePixels, paintableLayer, editActivePixels, contentRect,
    /** Replaces a layer's pixels without a history step; the caller commits one. */
    setLayerCanvas(layerId: string, c: HTMLCanvasElement) { putCanvas(layerId, c); },

    // --- Layers
    selectLayer(id: string, extend?: 'toggle' | 'range') {
      if (id !== activeLayerId) editingMaskLayerId = null;
      const current = selectedLayers().map(l => l.id);
      if (extend === 'range') {
        const rows = panelRows(layers).map(r => r.layer.id);
        const [from, to] = [rows.indexOf(activeLayerId), rows.indexOf(id)].sort((a, b) => a - b);
        selectedLayerIds = rows.slice(Math.max(0, from), to + 1);
        // The starting point stays, so that the range can be changed with another click.
        if (selectedLayerIds.includes(activeLayerId)) return;
      } else if (extend === 'toggle') {
        const rest = current.filter(other => other !== id);
        if (rest.length < current.length && rest.length > 0) {
          selectedLayerIds = rest;
          if (id === activeLayerId) activeLayerId = rest[rest.length - 1];
          return;
        }
        selectedLayerIds = [...rest, id];
      } else {
        selectedLayerIds = [];
      }
      activeLayerId = id;
      const text = findLayer(id)?.text;
      if (text) toolOptions = { ...toolOptions, text: { ...text.style } };
    },
    addLayer() {
      insertLayer(makeLayer(newId('layer'), `Layer ${layers.length + 1}`), makeCanvas(canvas.width, canvas.height), 'Add Layer');
    },
    /** Adds a picture as a centred layer, scaled down when it is larger than the document. */
    addImageLayer(src: HTMLCanvasElement, name: string) {
      const scale = Math.min(1, canvas.width / src.width, canvas.height / src.height);
      const w = Math.max(1, Math.round(src.width * scale)), h = Math.max(1, Math.round(src.height * scale));
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, w, h);
      insertLayer(
        makeLayer(newId('image'), name.replace(/\.[^.]+$/, ''), { x: Math.round((canvas.width - w) / 2), y: Math.round((canvas.height - h) / 2) }),
        c, 'Import Layer',
      );
      activeTool = 'move';
    },
    addDrawnLayer(name: string, label: string, draw: (ctx: CanvasRenderingContext2D) => void) {
      const c = makeCanvas(canvas.width, canvas.height);
      draw(c.getContext('2d')!);
      insertLayer(makeLayer(newId('layer'), name), c, label);
    },
    duplicateLayer(id: string) {
      const src = findLayer(id);
      if (!src) return;
      pushHistory('Duplicate Layer');
      const tree = withContents(layers, [id]);
      const ids = new Map(tree.map(l => [l.id, newId('copy')]));
      // Pixels can be shared: every edit makes its own copy first.
      const canvases = new Map(layerCanvases);
      const copies = tree.map(l => {
        const c = layerCanvases.get(l.id);
        if (c) canvases.set(ids.get(l.id)!, c);
        return l.id === id
          ? { ...l, id: ids.get(l.id)!, name: `${l.name} copy`, locked: false }
          : { ...l, id: ids.get(l.id)!, parent: ids.get(l.parent!) };
      });
      layerCanvases = canvases;
      const at = childrenOf(layers, src.parent).findIndex(l => l.id === id) + 1;
      layers = place([...layers, ...copies], ids.get(id)!, src.parent, at);
      activeLayerId = ids.get(id)!;
      editingMaskLayerId = null;
    },
    /** Deletes the layer, or all selected ones when it belongs to the selection. */
    deleteLayer(id: string) {
      const picked = selectedLayers().map(l => l.id);
      const gone = new Set(withContents(layers, picked.includes(id) ? picked : [id]).map(l => l.id));
      if (gone.size === 0) return;
      if (gone.size >= layers.length) { ui.notify('A project needs at least one layer.', 'info'); return; }
      if (lockedNotice([...gone])) return;
      pushHistory('Delete Layer');
      const at = layers.findIndex(l => gone.has(l.id));
      layers = layers.filter(l => !gone.has(l.id));
      if (gone.has(activeLayerId)) activeLayerId = layers[clamp(at - 1, 0, layers.length - 1)].id;
      if (gone.has(editingMaskLayerId ?? '')) editingMaskLayerId = null;
      layerCanvases = new Map([...layerCanvases].filter(([key]) => !gone.has(key)));
    },
    renameLayer(id: string, name: string) {
      pushHistory('Rename Layer');
      patchLayer(id, { name });
    },
    toggleLayerVisibility(id: string) {
      pushHistory('Layer Visibility');
      patchLayer(id, { visible: !findLayer(id)?.visible });
    },
    toggleLayerLock(id: string) {
      pushHistory('Lock Layer');
      patchLayer(id, { locked: !findLayer(id)?.locked });
    },
    moveLayerUp(id: string) { this.stepLayer(id, 1); },
    moveLayerDown(id: string) { this.stepLayer(id, -1); },
    /** One place up or down among its neighbours; at the end of a group the layer leaves it. */
    stepLayer(id: string, step: 1 | -1) {
      const layer = findLayer(id);
      if (!layer) return;
      const index = childrenOf(layers, layer.parent).findIndex(l => l.id === id) + step;
      const parent = findLayer(layer.parent ?? '');
      if (index >= 0 && index < childrenOf(layers, layer.parent).length) this.placeLayer(id, layer.parent, index);
      else if (parent) this.placeLayer(id, parent.parent, childrenOf(layers, parent.parent).findIndex(l => l.id === parent.id) + (step > 0 ? 1 : 0));
    },
    placeLayer(id: string, parent: string | undefined, index: number) {
      const next = place(layers, id, parent, index);
      if (next.every((l, i) => l.id === layers[i].id && l.parent === layers[i].parent)) return;
      pushHistory('Reorder Layers');
      layers = next;
    },
    /** 'after' means above the target in the picture, 'inside' puts the layer on top of a group's contents. */
    reorderLayer(dragId: string, targetId: string, position: 'before' | 'after' | 'inside') {
      const target = findLayer(targetId);
      if (dragId === targetId || !findLayer(dragId) || !target) return;
      if (position === 'inside') { this.placeLayer(dragId, targetId, childrenOf(layers, targetId).filter(l => l.id !== dragId).length); return; }
      const siblings = childrenOf(layers, target.parent).filter(l => l.id !== dragId);
      this.placeLayer(dragId, target.parent, siblings.findIndex(l => l.id === targetId) + (position === 'after' ? 1 : 0));
    },
    moveLayersFrom,
    nudgeLayer(dx: number, dy: number) {
      const ids = targetIds();
      if (lockedNotice(ids)) return;
      const before = captureState('Move', `nudge:${ids.join()}`);
      moveLayersFrom(before, ids, dx, dy);
      commitHistory(before);
    },
    isLocked: lockedNotice,
    /** Aligns the selected layers as one block with the document. */
    alignLayer(alignment: string) {
      const ids = targetIds();
      if (lockedNotice(ids)) return;
      const b = contentRect(...ids);
      if (!b) { ui.notify('This layer is empty.', 'info'); return; }
      let dx = 0, dy = 0;
      switch (alignment) {
        case 'left': dx = -b.x; break;
        case 'center-h': dx = (canvas.width - b.width) / 2 - b.x; break;
        case 'right': dx = canvas.width - b.width - b.x; break;
        case 'top': dy = -b.y; break;
        case 'center-v': dy = (canvas.height - b.height) / 2 - b.y; break;
        case 'bottom': dy = canvas.height - b.height - b.y; break;
      }
      const before = captureState('Align Layer');
      moveLayersFrom(before, ids, dx, dy);
      commitHistory(before);
    },

    // --- Groups, clipping, adjustment layers
    groupLayers() {
      const picked = selectedLayers();
      const top = picked[picked.length - 1];
      if (!top) return;
      pushHistory('Group Layers');
      const count = layers.filter(l => l.type === 'group').length;
      const group = makeLayer(newId('group'), `Group ${count + 1}`, { type: 'group', blendMode: 'Pass Through', parent: top.parent });
      const inside = new Set(picked.map(l => l.id));
      layers = arrange(layers.flatMap(l => {
        const moved = inside.has(l.id) ? { ...l, parent: group.id } : l;
        return l.id === top.id ? [moved, group] : [moved];
      }));
      activeLayerId = group.id;
      editingMaskLayerId = null;
    },
    ungroupLayers(id = activeLayerId) {
      const layer = findLayer(id);
      const group = layer?.type === 'group' ? layer : findLayer(layer?.parent ?? '');
      if (!group) { ui.notify('This layer is not in a group.', 'info'); return; }
      const children = childrenOf(layers, group.id);
      if (children.length === 0 && layers.length === 1) return;
      pushHistory('Ungroup Layers');
      layers = arrange(layers.filter(l => l.id !== group.id).map(l => (l.parent === group.id ? { ...l, parent: group.parent } : l)));
      if (activeLayerId === group.id) activeLayerId = (children[children.length - 1] ?? layers[layers.length - 1]).id;
      editingMaskLayerId = null;
    },
    /** Folding is only a matter of display, so it makes no history step. */
    toggleCollapsed(id: string) { patchLayer(id, { collapsed: !findLayer(id)?.collapsed }); },
    toggleClipping(id = activeLayerId) {
      const layer = findLayer(id);
      if (!layer) return;
      const siblings = childrenOf(layers, layer.parent);
      const below = siblings[siblings.findIndex(l => l.id === id) - 1];
      if (!layer.clipped && (!below || (below.type === 'adjustment' && !below.clipped))) {
        ui.notify('A clipping mask needs a layer with pixels directly below.', 'info');
        return;
      }
      pushHistory(layer.clipped ? 'Release Clipping Mask' : 'Clipping Mask');
      patchLayer(id, { clipped: !layer.clipped });
    },
    /**
     * Adds a layer that changes the colours of everything below it. A selection becomes its mask.
     * Makes no history step; the caller commits one.
     */
    addAdjustmentLayer(kind: string, name: string) {
      const count = layers.filter(l => l.adjustmentKind === kind).length;
      const mask = selection.mask ? { enabled: true, canvas: selection.mask } : undefined;
      insertLayer(makeLayer(newId('adjustment'), `${name} ${count + 1}`, { type: 'adjustment', adjustmentKind: kind, mask }), null, null);
      selection = NO_SELECTION;
    },

    // --- Text
    /** Adds a text layer, or draws an existing one again. Empty text removes the layer. */
    setText(id: string | null, text: Omit<TextData, 'matrix'>, matrix: DOMMatrix, key?: string) {
      const old = id === null ? undefined : findLayer(id);
      if (!text.content.trim()) {
        if (old && layers.length > 1) this.deleteLayer(old.id);
        return;
      }
      let drawn;
      try { drawn = renderText(text, matrix); } catch { ui.notify('The text would be too large.', 'error'); return; }
      const patch = { x: drawn.x, y: drawn.y, text: drawn.text };
      if (!old?.text) {
        insertLayer(makeLayer(newId('text'), textName(text.content), patch), drawn.canvas, 'Text');
        return;
      }
      pushHistory('Edit Text', key);
      putCanvas(old.id, drawn.canvas);
      patchLayer(old.id, { ...patch, name: old.name === textName(old.text.content) ? textName(text.content) : old.name });
    },
    /** Changes one property of the text tool and, when a text layer is active, of that layer. */
    setTextStyle(key: string, value: any) {
      this.updateToolOption('text', key, value);
      const layer = findLayer(activeLayerId);
      if (activeTool !== 'text' || !layer?.text || hiddenLayerId !== null || lockedNotice([layer.id])) return;
      this.setText(layer.id, { ...layer.text, style: { ...layer.text.style, [key]: value } }, textMatrix(layer, layer.text), `text:${layer.id}:${key}`);
    },
    /** Turns text or a group into plain pixels. */
    rasterizeLayer(id = activeLayerId) {
      const layer = findLayer(id);
      if (layer?.type === 'group') { this.mergeGroup(id); return; }
      if (!layer?.text) { ui.notify('This layer already consists of pixels.', 'info'); return; }
      pushHistory('Rasterize Layer');
      patchLayer(id, { text: undefined });
    },

    /** Makes the transformation shown by layerPreview permanent. */
    bakeLayerPreview(label: string) {
      if (!layerPreview) return;
      const { layerIds, matrix } = layerPreview;
      layerPreview = null;
      const canvases = new Map(layerCanvases);
      const patches = new Map<string, Partial<Layer>>();
      try {
        for (const layer of layers.filter(l => layerIds.includes(l.id))) {
          const patch: Partial<Layer> = {};
          if (layer.mask?.canvas) patch.mask = { ...layer.mask, canvas: transformed(layer.mask.canvas, matrix, 0, 0, canvas.width, canvas.height) };
          const src = layerCanvases.get(layer.id);
          if (src && layer.text) {
            const drawn = renderText(layer.text, matrix.multiply(textMatrix(layer, layer.text)));
            canvases.set(layer.id, drawn.canvas);
            Object.assign(patch, { x: drawn.x, y: drawn.y, text: drawn.text });
          } else if (src) {
            // Size of the result, so that nothing outside the document is cut off.
            const corners = [[0, 0], [src.width, 0], [0, src.height], [src.width, src.height]]
              .map(([cx, cy]) => matrix.transformPoint({ x: layer.x + cx, y: layer.y + cy }));
            const left = Math.floor(Math.min(...corners.map(p => p.x))), top = Math.floor(Math.min(...corners.map(p => p.y)));
            const w = Math.max(1, Math.ceil(Math.max(...corners.map(p => p.x))) - left), h = Math.max(1, Math.ceil(Math.max(...corners.map(p => p.y))) - top);
            validateDimensions(w, h);
            canvases.set(layer.id, transformed(src, new DOMMatrix().translate(-left, -top).multiply(matrix), layer.x, layer.y, w, h));
            Object.assign(patch, { x: left, y: top });
          }
          patches.set(layer.id, patch);
        }
      } catch {
        ui.notify('The layer would be too large.', 'error');
        return;
      }
      pushHistory(label);
      layerCanvases = canvases;
      layers = layers.map(l => ({ ...l, ...patches.get(l.id) }));
    },
    mergeGroup(id: string) {
      const group = findLayer(id);
      if (group?.type !== 'group') return;
      // Opacity, blend mode and clipping stay on the layer, everything else becomes pixels.
      const c = mergedCanvas(withContents(layers, [id]).map(l => (l.id === id ? { ...l, visible: true, opacity: 100, blendMode: 'Normal', clipped: false } : l)));
      pushHistory('Merge Group');
      const { name, visible, locked, opacity, blendMode, parent, clipped } = group;
      replaceWithPixels(id, makeLayer(id, name, {
        visible, locked, opacity, blendMode: blendMode === 'Pass Through' ? 'Normal' : blendMode, parent, clipped,
      }), c);
    },
    /** Merges the selected layers, the active group, or the active layer with the one below. */
    mergeDown() {
      const active = findLayer(activeLayerId);
      if (!active) return;
      const picked = selectedLayers();
      if (picked.length === 1 && active.type === 'group') { this.mergeGroup(active.id); return; }
      const siblings = childrenOf(layers, active.parent);
      const below = siblings[siblings.findIndex(l => l.id === activeLayerId) - 1];
      const parts = picked.length > 1 ? picked : below ? [below, active] : [];
      if (parts.length === 0) { ui.notify('There is no layer below to merge with.', 'info'); return; }
      if (!parts.every(l => isShown(layers, l))) { ui.notify('Show both layers before merging them.', 'info'); return; }
      const lower = parts[0];
      if (lower.type === 'adjustment') { ui.notify('An adjustment layer has no pixels to merge into.', 'info'); return; }
      const c = mergedCanvas(withContents(layers, parts.map(l => l.id)));
      pushHistory(picked.length > 1 ? 'Merge Layers' : 'Merge Down');
      const removed = withContents(layers, parts.slice(1).map(l => l.id)).map(l => l.id);
      replaceWithPixels(lower.id, makeLayer(lower.id, lower.name, { locked: lower.locked, parent: lower.parent, clipped: lower.clipped }), c, removed);
    },
    flattenImage() {
      const c = makeCanvas(canvas.width, canvas.height);
      const ctx = c.getContext('2d')!;
      // Blend modes and adjustment layers act on the document colour too, so it becomes part of the picture.
      if (canvas.background !== 'transparent') {
        ctx.fillStyle = canvas.background;
        ctx.fillRect(0, 0, c.width, c.height);
      }
      drawLayers(ctx, layers, layerCanvases, canvas.width, canvas.height);
      pushHistory('Flatten Image');
      layers = sampleLayers;
      layerCanvases = new Map([['background', c]]);
      activeLayerId = 'background';
      editingMaskLayerId = null;
    },
    /** Changes styles without a history step; the caller commits one. */
    setLayerStyles(id: string, styles: LayerStyles) { patchLayer(id, { styles }); },
    setCornerRadius(id: string, radius: number) {
      pushHistory('Round Corners');
      patchLayer(id, { cornerRadius: radius });
    },
    /** Changes adjustments without a history step; the caller commits one. */
    setAdjustments(id: string, patch: Partial<Adjustments>) {
      patchLayer(id, { adjustments: { ...defaultAdjustments(), ...findLayer(id)?.adjustments, exact: undefined, ...patch } });
    },
    invertLayer() {
      pushHistory('Invert');
      this.setAdjustments(activeLayerId, { invert: !findLayer(activeLayerId)?.adjustments?.invert });
    },

    // --- Masks
    addLayerMaskFromSelection() {
      if (!selection.mask) { ui.notify('Select an area first.', 'info'); return; }
      const mask = selection.mask;
      setMask('Add Mask', () => mask);
      selection = NO_SELECTION;
    },
    addLayerMaskRevealAll() { setMask('Add Mask', fullMask); },
    addLayerMaskHideAll() { setMask('Add Mask', () => makeCanvas(canvas.width, canvas.height)); },
    deleteLayerMask() {
      if (!findLayer(activeLayerId)?.mask) { ui.notify('This layer has no mask.', 'info'); return; }
      pushHistory('Delete Mask');
      patchLayer(activeLayerId, { mask: undefined });
      editingMaskLayerId = null;
    },
    toggleLayerMask() {
      const mask = findLayer(activeLayerId)?.mask;
      if (!mask) { ui.notify('This layer has no mask.', 'info'); return; }
      pushHistory('Toggle Mask');
      patchLayer(activeLayerId, { mask: { ...mask, enabled: !mask.enabled } });
    },
    startMaskEditing(layerId: string) {
      if (!findLayer(layerId)?.mask) return;
      activeLayerId = layerId;
      editingMaskLayerId = layerId;
      if (!['eraser', 'gradient', 'bucket'].includes(activeTool)) activeTool = 'brush';
    },
    stopMaskEditing() { editingMaskLayerId = null; },
    /** Private copy of the mask being edited, like editablePixels. */
    editableMask() {
      const mask = findLayer(editingMaskLayerId ?? '')?.mask;
      if (!mask?.canvas) return null;
      const target = cloneCanvas(mask.canvas);
      patchLayer(editingMaskLayerId!, { mask: { ...mask, canvas: target } });
      return { target, base: mask.canvas, offsetX: 0, offsetY: 0 };
    },

    // --- Selection
    setMaskSelection, applySelection,
    selectRect(x: number, y: number, w: number, h: number) { applySelection('rectangle', shapeMask(ctx => ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)))); },
    selectEllipse(x: number, y: number, w: number, h: number) { applySelection('ellipse', shapeMask(ctx => ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2))); },
    selectPolygon(points: { x: number; y: number }[]) {
      applySelection('lasso', shapeMask(ctx => points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))), points);
    },
    /** Moves the outline of the selection, not the pixels. */
    moveSelectionFrom(from: SelectionState, dx: number, dy: number) {
      if (!from.mask) return;
      const mask = makeCanvas(canvas.width, canvas.height);
      mask.getContext('2d')!.drawImage(from.mask, Math.round(dx), Math.round(dy));
      const bounds = contentBounds(mask);
      selection = bounds
        ? { ...from, mask, bounds, points: from.points.map(p => ({ x: p.x + Math.round(dx), y: p.y + Math.round(dy) })) } : NO_SELECTION;
    },
    restoreSelection(v: SelectionState) { selection = v; },
    selectAll() {
      const mask = fullMask();
      selection = { type: 'rectangle', mask, bounds: { x: 0, y: 0, width: canvas.width, height: canvas.height }, points: [] };
    },
    deselect() { selection = NO_SELECTION; },
    selectInverse() {
      if (!selection.mask) { this.selectAll(); return; }
      setMaskSelection(inverted(selection.mask));
    },
    selectFeather(radius: number) { changeSelection(mask => blurredShape(mask, '#ffffff', radius * 2)); },
    selectExpand(px: number) { changeSelection(mask => dilate(mask, px)); },
    selectContract(px: number) { changeSelection(mask => erode(mask, px)); },

    savePath() {
      if (!selection.mask) { ui.notify('Select an area first, then save it as a path.', 'info'); return; }
      const mask = selection.mask;
      pushHistory('Create Path');
      paths = [...paths, { id: newId('path'), name: `Path ${paths.length + 1}`, mask }];
    },
    loadPath(id: string) {
      const p = paths.find(item => item.id === id);
      if (p) setMaskSelection(p.mask);
    },
    deletePath(id: string) {
      pushHistory('Delete Path');
      paths = paths.filter(p => p.id !== id);
    },

    /** Fills the selection, or the whole layer, with one colour. */
    fillSelection(color: string, label = 'Fill') {
      const mask = selection.mask;
      editActivePixels(label, (ctx, ox, oy) => {
        const paint = makeCanvas(canvas.width, canvas.height);
        const p = paint.getContext('2d')!;
        p.fillStyle = color;
        p.fillRect(0, 0, paint.width, paint.height);
        if (mask) { p.globalCompositeOperation = 'destination-in'; p.drawImage(mask, 0, 0); }
        ctx.drawImage(paint, -ox, -oy);
      });
    },

    // --- Clipboard
    get copiedCanvas() { return clipboard?.canvas; },
    isOwnCopy(width: number, height: number) { return clipboard?.canvas.width === width && clipboard.canvas.height === height; },
    copySelection(): boolean {
      const layer = findLayer(activeLayerId);
      const src = layerCanvases.get(activeLayerId);
      if (!layer || !src) { ui.notify('Select a layer with pixels first.', 'info'); return false; }
      const b = selection.bounds ?? contentRect(activeLayerId);
      if (!b) { ui.notify('This layer is empty.', 'info'); return false; }
      const c = makeCanvas(b.width, b.height);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(src, layer.x - b.x, layer.y - b.y);
      if (selection.mask) {
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(selection.mask, -b.x, -b.y);
      }
      clipboard = { canvas: c, x: b.x, y: b.y };
      this.clipboardFresh = true;
      return true;
    },
    cutSelection() { if (this.copySelection()) this.clearSelection('Cut'); },
    /** Removes the selected pixels, or everything on the layer after a cut without a selection. */
    clearSelection(label = 'Delete') {
      const mask = selection.mask;
      if (!mask && label === 'Delete') { ui.notify('Select the area to delete first.', 'info'); return; }
      editActivePixels(label, (ctx, ox, oy) => {
        if (!mask) { ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); return; }
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(mask, -ox, -oy);
        ctx.globalCompositeOperation = 'source-over';
      });
    },
    /** Copies the selected pixels to a new layer, or the whole layer when nothing is selected. */
    layerViaCopy() {
      if (!selection.mask) { this.duplicateLayer(activeLayerId); return; }
      const kept = clipboard;
      if (this.copySelection()) this.pasteClipboard();
      clipboard = kept;
    },
    pasteClipboard() {
      if (!clipboard) { ui.notify('Nothing has been copied yet.', 'info'); return; }
      insertLayer(makeLayer(newId('pasted'), 'Pasted Layer', { x: clipboard.x, y: clipboard.y }), clipboard.canvas, 'Paste');
      selection = NO_SELECTION;
      activeTool = 'move';
    },

    // --- Document geometry
    rotateCanvas(degrees: number) {
      const { width: w, height: h } = canvas;
      const quarter = ((Math.round(degrees / 90) % 4) + 4) % 4;
      if (quarter === 0) return;
      const [nw, nh] = quarter === 2 ? [w, h] : [h, w];
      mapDocument('Rotate', nw, nh, ctx => {
        ctx.translate(nw / 2, nh / 2);
        ctx.rotate((quarter * Math.PI) / 2);
        ctx.translate(-w / 2, -h / 2);
      });
    },
    flipCanvas(horizontal: boolean) {
      const { width: w, height: h } = canvas;
      mapDocument('Flip', w, h, ctx => {
        ctx.translate(horizontal ? w : 0, horizontal ? 0 : h);
        ctx.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
      });
    },
    /** Image Size: scales the content. */
    resizeImage(w: number, h: number) {
      const sx = w / canvas.width, sy = h / canvas.height;
      mapDocument('Image Size', w, h, ctx => ctx.scale(sx, sy));
    },
    /** Canvas Size: keeps the content and adds or removes space. Anchor 0-8 is the cell that stays in place. */
    resizeCanvas(w: number, h: number, anchor = 4) {
      const dx = Math.round(((w - canvas.width) * (anchor % 3)) / 2), dy = Math.round(((h - canvas.height) * Math.floor(anchor / 3)) / 2);
      mapDocument('Canvas Size', w, h, ctx => ctx.translate(dx, dy));
    },
    applyCrop() {
      const left = clamp(Math.round(cropRect.x), 0, canvas.width), top = clamp(Math.round(cropRect.y), 0, canvas.height);
      const w = clamp(Math.round(cropRect.x + cropRect.w), 0, canvas.width) - left;
      const h = clamp(Math.round(cropRect.y + cropRect.h), 0, canvas.height) - top;
      if (cropActive && w > 0 && h > 0) mapDocument('Crop', w, h, ctx => ctx.translate(-left, -top));
      this.cancelCrop();
    },
    cancelCrop() {
      cropActive = false;
      cropRect = { x: 0, y: 0, w: 0, h: 0 };
    },
    setBackground(background: string) { canvas = { ...canvas, background }; },

    // --- Project
    setProject(name: string, w: number, h: number, bg: string, img?: CanvasImageSource) {
      validateDimensions(w, h);
      const c = makeCanvas(w, h);
      if (img) c.getContext('2d')!.drawImage(img, 0, 0, w, h);
      this.loadLayers(name, w, h, bg, [{ layer: sampleLayers[0], canvas: c }]);
    },
    /** Replaces the whole document. Layers are listed bottom to top. */
    loadLayers(name: string, w: number, h: number, bg: string, items: { layer: Layer; canvas?: HTMLCanvasElement }[]) {
      projectName = name;
      projectFormat = 'psd';
      canvas = { ...canvas, width: w, height: h, background: bg, fitToScreen: true, panX: 0, panY: 0 };
      layers = arrange(items.map(i => i.layer));
      layerCanvases = new Map(items.flatMap(i => (i.canvas ? [[i.layer.id, i.canvas] as const] : [])));
      activeLayerId = layers[layers.length - 1].id;
      selectedLayerIds = [];
      resetDocumentState();
    },
    /** Decodes everything first, so a damaged file leaves the open project untouched. */
    async loadProject(data: ProjectData) {
      const { width, height } = data.canvas;
      const items = await Promise.all(data.layers.map(async layer => {
        const url = data.layerPixelData?.[layer.id];
        let c = layer.type === 'group' || layer.type === 'adjustment' ? undefined : makeCanvas(width, height);
        if (url && c) {
          const img = await loadImageFromUrl(url);
          c = makeCanvas(img.naturalWidth, img.naturalHeight);
          c.getContext('2d')!.drawImage(img, 0, 0);
        }
        const mask = layer.mask?.imageData
          ? { enabled: layer.mask.enabled, canvas: await decodeMask(layer.mask.imageData, width, height) } : undefined;
        return { layer: makeLayer(layer.id, layer.name, { ...layer, mask }), canvas: c };
      }));
      const loadedPaths = await Promise.all((data.paths ?? []).map(async p => (
        { id: p.id, name: p.name, mask: await decodeMask(p.imageData, width, height) }
      )));
      this.loadLayers(data.metadata.name, width, height, data.canvas.background ?? '#ffffff', items);
      paths = loadedPaths;
      projectFormat = data.metadata.format === 'psd' ? 'psd' : 'reevimg';
    },
    getProjectData,
    markModified() {
      projectModified = true;
      scheduleRecovery();
    },
    markSaved() {
      projectModified = false;
      clearTimeout(recoveryTimer);
    },
    renameProject(name: string) {
      if (!name.trim() || name.trim() === projectName) return;
      projectName = name.trim();
      projectModified = true;
      scheduleRecovery();
    },
    makeLayer,
  };
}

export const editor = createEditorState();
