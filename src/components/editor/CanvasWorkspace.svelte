<script lang="ts">
  import { untrack } from 'svelte';
  import { X } from '@lucide/svelte';
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { setRenderCallback, cancelPendingRender, markDirty } from '../../lib/rendering/renderScheduler';
  import { dilate, makeCanvas, touchCanvas } from '../../lib/rendering/composite';
  import { Stroke } from '../../lib/stroke';
  import { measureText, textMatrix } from '../../lib/text';
  import { runWorkerJob } from '../../lib/workers/workerClient';
  import { exportDocument } from '../../services/exportService';
  import { openFile, runAction } from '../../services/actions';
  import type { Layer, SelectionState, TextStyle } from '../../types/editor';
  import CanvasControls from './CanvasControls.svelte';
  import ContextMenu from './ContextMenu.svelte';

  type Point = { x: number; y: number };
  type Rect = { x: number; y: number; w: number; h: number };
  /** What the pointer is doing between press and release. */
  interface Gesture {
    move?: (p: Point, e: PointerEvent) => void;
    end?: (p: Point, e: PointerEvent) => void;
    cancel?: () => void;
  }

  let canvasEl: HTMLCanvasElement | undefined = $state();
  let containerEl: HTMLDivElement | undefined = $state();
  let maskOverlayEl: HTMLCanvasElement | undefined = $state();
  let textInputEl: HTMLTextAreaElement | undefined = $state();
  let viewWidth = $state(0);
  let viewHeight = $state(0);
  let isDraggingOver = $state(false);
  let ctxMenu = $state<Point | null>(null);
  let pointer = $state<Point | null>(null);
  let canvasSizeFlash = $state(false);

  let gesture: Gesture | null = null;
  const touches = new Map<number, Point>();
  let pinch: { distance: number; center: Point } | null = null;

  let marqueeDraft = $state.raw<Rect | null>(null);
  let lassoPoints = $state.raw<Point[]>([]);
  /** Corners of an unfinished polygonal lasso are fixed by clicks, so it lasts longer than one gesture. */
  let polygonOpen = $state(false);
  let polygonHover = $state<Point | null>(null);
  /** The matrix leads from text coordinates to the document; `layerId` names the text layer being changed. */
  let textBox = $state.raw<(Rect & { text: string; active: boolean; layerId: string | null; matrix: DOMMatrix }) | null>(null);
  let draft: { tool: 'shape' | 'gradient'; from: Point; to: Point } | null = null;
  /** From the clone source to the painted point; kept between strokes when they are aligned. */
  let cloneOffset: Point | null = null;
  let healing = false;
  /** Outline shown while a layer is being scaled or rotated. */
  let transformDraft = $state.raw<(Rect & { rotation: number }) | null>(null);
  let isMovingLayer = $state(false);

  const docWidth = $derived(editor.canvas.width);
  const docHeight = $derived(editor.canvas.height);
  const background = $derived(editor.canvas.background);
  const scale = $derived(editor.canvas.zoom / 100);
  const tool = $derived(editor.activeTool);
  const brushOptions = $derived(editor.toolOptions[tool === 'eraser' ? 'eraser' : 'brush']);
  const showCursor = $derived(tool === 'brush' || tool === 'eraser' || tool === 'clone' || tool === 'healing');
  const usesSource = $derived(tool === 'clone' || tool === 'healing');
  const maskEditIndicator = $derived(editor.editingMaskLayerId !== null);
  const cursors: Record<string, string> = {
    move: 'default', hand: 'grab', zoom: 'zoom-in', text: 'text', brush: 'crosshair', eraser: 'crosshair', clone: 'crosshair', healing: 'crosshair',
  };

  // --- Coordinates -----------------------------------------------------------

  /** Distance from the centre of the view, in screen pixels. */
  function fromCenter(clientX: number, clientY: number): Point {
    const rect = containerEl!.getBoundingClientRect();
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 };
  }

  function toDocument(e: { clientX: number; clientY: number }): Point {
    const p = fromCenter(e.clientX, e.clientY);
    return { x: (p.x - editor.canvas.panX) / scale + docWidth / 2, y: (p.y - editor.canvas.panY) / scale + docHeight / 2 };
  }

  /** CSS position of a document point inside the canvas area. */
  function place(x: number, y: number): string {
    return `left:calc(50% + ${editor.canvas.panX + (x - docWidth / 2) * scale}px);top:calc(50% + ${editor.canvas.panY + (y - docHeight / 2) * scale}px);`;
  }

  function placeRect(r: Rect): string {
    return `${place(r.x, r.y)}width:${r.w * scale}px;height:${r.h * scale}px;`;
  }

  function rectFrom(a: Point, b: Point, ratio = 0): Rect {
    let w = b.x - a.x, h = b.y - a.y;
    if (ratio > 0) {
      if (Math.abs(w) > Math.abs(h) * ratio) h = (Math.sign(h) || 1) * (Math.abs(w) / ratio);
      else w = (Math.sign(w) || 1) * Math.abs(h) * ratio;
    }
    return { x: Math.min(a.x, a.x + w), y: Math.min(a.y, a.y + h), w: Math.abs(w), h: Math.abs(h) };
  }

  const isClick = (r: Rect) => r.w * scale < 3 && r.h * scale < 3;
  const insideDocument = (p: Point) => p.x >= 0 && p.y >= 0 && p.x < docWidth && p.y < docHeight;

  // --- Fit to screen ---------------------------------------------------------

  $effect(() => {
    if (!editor.canvas.fitToScreen || !viewWidth || !viewHeight) return;
    // Leaves room for the zoom bar at the bottom.
    const fit = Math.min((viewWidth - Math.min(64, viewWidth * 0.1)) / docWidth, (viewHeight - 112) / docHeight, 1);
    const zoom = Math.max(1, fit * 100);
    untrack(() => { if (Math.abs(zoom - editor.canvas.zoom) > 0.001) editor.canvas = { ...editor.canvas, zoom }; });
  });

  // --- Rendering ---------------------------------------------------------------

  let documentCanvas: HTMLCanvasElement | null = null;
  let checkerboard: CanvasPattern | null = null;

  function render() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d')!;
    documentCanvas = exportDocument(documentCanvas, { preview: editor.layerPreview, hide: editor.hiddenLayerId, fast: true });
    editor.mainCanvas = documentCanvas;

    if (canvasEl.width !== docWidth || canvasEl.height !== docHeight) {
      canvasEl.width = docWidth;
      canvasEl.height = docHeight;
    }
    ctx.globalCompositeOperation = 'source-over';
    if (background === 'transparent') {
      checkerboard ??= makeCheckerboard(ctx);
      ctx.fillStyle = checkerboard;
      ctx.fillRect(0, 0, docWidth, docHeight);
    }
    ctx.drawImage(documentCanvas, 0, 0);
    if (draft?.tool === 'shape') drawShape(ctx, draft.from, draft.to);
    if (draft?.tool === 'gradient') {
      ctx.globalAlpha = editor.toolOptions.gradient.opacity / 100;
      ctx.drawImage(gradientPicture(draft.from, draft.to), 0, 0);
      ctx.globalAlpha = 1;
    }

    const { red, green, blue } = ui.channels;
    if (!red || !green || !blue) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${red ? 255 : 0},${green ? 255 : 0},${blue ? 255 : 0})`;
      ctx.fillRect(0, 0, docWidth, docHeight);
    }
  }

  function makeCheckerboard(ctx: CanvasRenderingContext2D): CanvasPattern {
    const tile = makeCanvas(16, 16);
    const t = tile.getContext('2d')!;
    t.fillStyle = '#999999';
    t.fillRect(0, 0, 16, 16);
    t.fillStyle = '#cccccc';
    t.fillRect(0, 0, 8, 8);
    t.fillRect(8, 8, 8, 8);
    return ctx.createPattern(tile, 'repeat')!;
  }

  $effect(() => {
    setRenderCallback(render);
    return cancelPendingRender;
  });

  $effect(() => {
    void [docWidth, docHeight, background, editor.layers, editor.layerCanvases, editor.layerPreview, editor.hiddenLayerId, ui.channels, canvasEl];
    markDirty();
  });

  let previousSize = '';
  $effect(() => {
    const size = `${docWidth}x${docHeight}`;
    if (previousSize && size !== previousSize) {
      canvasSizeFlash = true;
      setTimeout(() => { canvasSizeFlash = false; }, 500);
    }
    previousSize = size;
  });

  /** Outline width of an irregular selection, in document pixels. */
  const outlineWidth = $derived(Math.max(1, Math.round(1.5 / scale)));
  $effect(() => {
    const mask = editor.selection.mask;
    if (!maskOverlayEl || !mask) return;
    maskOverlayEl.width = mask.width;
    maskOverlayEl.height = mask.height;
    const ctx = maskOverlayEl.getContext('2d')!;
    ctx.drawImage(dilate(mask, outlineWidth), 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(0, 0, mask.width, mask.height);
    const tint = makeCanvas(mask.width, mask.height);
    const t = tint.getContext('2d')!;
    t.drawImage(mask, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = 'rgba(124,92,235,0.25)';
    t.fillRect(0, 0, mask.width, mask.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(tint, 0, 0);
  });

  // --- Painting ----------------------------------------------------------------

  function startStroke(p: Point): Gesture | null {
    const editingMask = maskEditIndicator && !usesSource;
    if (!editingMask && !editor.paintableLayer()) return null;
    const before = editor.captureState(editingMask ? 'Edit Mask' : tool === 'eraser' ? 'Eraser' : tool === 'clone' ? 'Clone Stamp' : tool === 'healing' ? 'Healing Brush' : 'Brush');
    let clone;
    if (usesSource) {
      const source = editor.cloneSource!;
      if (!cloneOffset || !editor.toolOptions.clone.aligned) cloneOffset = { x: p.x - source.x, y: p.y - source.y };
      clone = { source: exportDocument(), dx: cloneOffset.x, dy: cloneOffset.y };
    }
    const edit = editingMask ? editor.editableMask() : editor.editablePixels(editor.activeLayerId);
    if (!edit) return null;
    const stroke = new Stroke({
      ...edit,
      size: brushOptions.size, hardness: brushOptions.hardness, opacity: brushOptions.opacity, flow: brushOptions.flow ?? 100,
      square: brushOptions.shape === 'square',
      color: editingMask ? '#ffffff' : editor.fgColor,
      erase: tool === 'eraser' || (editingMask && editor.maskEditMode === 'hide'),
      selection: editor.selection.mask,
      clone,
    });
    stroke.to(p.x, p.y);
    markDirty();
    return {
      move: (_p, e) => {
        const events = e.getCoalescedEvents?.() ?? [];
        for (const step of events.length ? events : [e]) {
          const at = toDocument(step);
          stroke.to(at.x, at.y);
        }
        markDirty();
      },
      end: () => {
        editor.commitHistory(before);
        if (tool === 'healing') finishHealing(stroke);
      },
      cancel: () => editor.restoreState(before),
    };
  }

  async function finishHealing(stroke: Stroke) {
    healing = true;
    try {
      await stroke.heal();
      editor.contentChanged();
      markDirty();
    } catch (err) {
      console.error(err);
      ui.notify('Healing Brush failed.', 'error');
    }
    healing = false;
  }

  function startClone(p: Point, e: PointerEvent): Gesture | null {
    if (!e.altKey && editor.cloneSource) return startStroke(p);
    // Touch screens have no Alt key: the first tap sets the source there.
    if (e.altKey || e.pointerType === 'touch') {
      editor.cloneSource = p;
      cloneOffset = null;
      if (!e.altKey) ui.notify('Clone source set. Now paint where you want the copy.', 'info');
    } else {
      ui.notify('Alt+click the place you want to clone from first.', 'info');
    }
    return null;
  }

  function drawShape(ctx: CanvasRenderingContext2D, from: Point, to: Point) {
    const o = editor.toolOptions.shape;
    const r = rectFrom(from, to);
    ctx.save();
    ctx.fillStyle = o.fill;
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = o.strokeWidth;
    ctx.beginPath();
    if (o.shapeType === 'line') {
      // A line has no inside, so without a stroke width it uses the fill colour.
      if (!(o.strokeWidth > 0)) { ctx.strokeStyle = o.fill; ctx.lineWidth = 2; }
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else {
      if (o.shapeType === 'ellipse') ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2);
      else ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();
      if (o.strokeWidth > 0) ctx.stroke();
    }
    ctx.restore();
  }

  /** The gradient across the whole document, limited to the selection. */
  function gradientPicture(from: Point, to: Point): HTMLCanvasElement {
    const o = editor.toolOptions.gradient;
    const c = makeCanvas(docWidth, docHeight);
    const ctx = c.getContext('2d')!;
    const g = o.type === 'radial'
      ? ctx.createRadialGradient(from.x, from.y, 0, from.x, from.y, Math.max(0.01, Math.hypot(to.x - from.x, to.y - from.y)))
      : ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    // On a mask, white shows and transparency hides.
    const start = maskEditIndicator ? '#ffffff' : editor.fgColor;
    g.addColorStop(0, start);
    g.addColorStop(1, maskEditIndicator || o.fill === 'fg-transparent' ? `${start}00` : editor.bgColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    limitToSelection(ctx);
    return c;
  }

  function limitToSelection(ctx: CanvasRenderingContext2D) {
    if (!editor.selection.mask) return;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(editor.selection.mask, 0, 0);
  }

  /** Puts a picture of the document's size on the active layer, or on the mask that is being edited. */
  function applyPicture(label: string, picture: HTMLCanvasElement, opacity: number, replaceMask = false) {
    if (!maskEditIndicator) {
      editor.editActivePixels(label, (ctx, ox, oy) => { ctx.globalAlpha = opacity / 100; ctx.drawImage(picture, -ox, -oy); });
      return;
    }
    const before = editor.captureState('Edit Mask');
    const edit = editor.editableMask();
    if (!edit) return;
    const ctx = edit.target.getContext('2d')!;
    ctx.save();
    if (replaceMask) {
      ctx.globalCompositeOperation = 'destination-out';
      if (editor.selection.mask) ctx.drawImage(editor.selection.mask, 0, 0);
      else ctx.fillRect(0, 0, docWidth, docHeight);
      ctx.globalCompositeOperation = 'source-over';
    } else if (editor.maskEditMode === 'hide') {
      ctx.globalCompositeOperation = 'destination-out';
    }
    ctx.drawImage(picture, 0, 0);
    ctx.restore();
    touchCanvas(edit.target);
    editor.commitHistory(before);
    markDirty();
  }

  function startGradient(from: Point): Gesture | null {
    if (!maskEditIndicator && !editor.paintableLayer()) return null;
    const finish = () => { draft = null; markDirty(); };
    return {
      move: (p, e) => {
        let to = p;
        if (e.shiftKey) {
          // Steps of 45 degrees.
          const length = Math.hypot(p.x - from.x, p.y - from.y);
          const angle = Math.round(Math.atan2(p.y - from.y, p.x - from.x) / (Math.PI / 4)) * (Math.PI / 4);
          to = { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
        }
        draft = { tool: 'gradient', from, to };
        markDirty();
      },
      end: () => {
        const line = draft;
        finish();
        if (!line || isClick(rectFrom(line.from, line.to))) return;
        applyPicture('Gradient', gradientPicture(line.from, line.to), editor.toolOptions.gradient.opacity, true);
      },
      cancel: finish,
    };
  }

  async function paintBucket(p: Point) {
    if (!insideDocument(p) || (!maskEditIndicator && !editor.paintableLayer())) return;
    const layerId = editor.activeLayerId;
    const options = editor.toolOptions.bucket;
    const area = await similarArea(p, options);
    if (!area || editor.activeLayerId !== layerId) return;
    const ctx = area.getContext('2d')!;
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = maskEditIndicator ? '#ffffff' : editor.fgColor;
    ctx.fillRect(0, 0, area.width, area.height);
    limitToSelection(ctx);
    applyPicture('Paint Bucket', area, options.opacity);
  }

  function startShape(from: Point): Gesture | null {
    // Shapes on top of text, a group or an adjustment layer get a layer of their own.
    const layer = editor.activeLayer;
    const needsLayer = !!layer && (layer.type !== 'image' || !!layer.text);
    if (!needsLayer && !editor.paintableLayer()) return null;
    const finish = () => { draft = null; markDirty(); };
    return {
      move: (p, e) => {
        let to = p;
        if (e.shiftKey) {
          const size = Math.max(Math.abs(p.x - from.x), Math.abs(p.y - from.y));
          to = { x: from.x + size * (Math.sign(p.x - from.x) || 1), y: from.y + size * (Math.sign(p.y - from.y) || 1) };
        }
        draft = { tool: 'shape', from, to };
        markDirty();
      },
      end: () => {
        const shape = draft;
        finish();
        if (!shape || isClick(rectFrom(shape.from, shape.to))) return;
        if (needsLayer) editor.addLayer();
        const c = makeCanvas(docWidth, docHeight);
        const ctx = c.getContext('2d')!;
        drawShape(ctx, shape.from, shape.to);
        limitToSelection(ctx);
        editor.editActivePixels('Shape', (target, ox, oy) => target.drawImage(c, -ox, -oy));
      },
      cancel: finish,
    };
  }

  function pickColor(p: Point) {
    if (!insideDocument(p) || !documentCanvas) return;
    const [r, g, b, a] = documentCanvas.getContext('2d')!.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
    if (a > 0) editor.fgColor = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  // --- Moving and transforming ---------------------------------------------------

  function layerAt(p: Point): string | undefined {
    return [...editor.layers].reverse().find(l => {
      const c = editor.getLayerCanvas(l.id);
      const x = Math.floor(p.x - l.x), y = Math.floor(p.y - l.y);
      if (!c || !editor.isShown(l) || l.locked || x < 0 || y < 0 || x >= c.width || y >= c.height) return false;
      return c.getContext('2d')!.getImageData(x, y, 1, 1).data[3] > 0;
    })?.id;
  }

  function startMove(from: Point, e: PointerEvent): Gesture {
    if (editor.autoSelect || e.ctrlKey || e.metaKey) {
      const hit = layerAt(from);
      if (hit && e.shiftKey) editor.selectLayer(hit, 'toggle');
      else if (hit && !editor.targetIds.includes(hit)) editor.selectLayer(hit);
    }
    let ids = editor.targetIds;
    let before = editor.captureState('Move');
    let refused = false;
    return {
      move: (p) => {
        if (refused || (!isMovingLayer && isClick(rectFrom(from, p)))) return;
        if (!isMovingLayer && !e.altKey && editor.isLocked(ids)) { refused = true; return; }
        if (!isMovingLayer && e.altKey) {
          // Alt drags a copy and leaves the original in place.
          editor.duplicateLayer(editor.activeLayerId);
          ids = editor.targetIds;
          before = editor.captureState('Move');
        }
        isMovingLayer = true;
        editor.moveLayersFrom(before, ids, p.x - from.x, p.y - from.y);
      },
      end: () => {
        if (isMovingLayer) editor.commitHistory(before);
        isMovingLayer = false;
      },
      cancel: () => { isMovingLayer = false; editor.restoreState(before); },
    };
  }

  const transformRect = $derived.by((): Rect | null => {
    if (tool !== 'move' || !editor.showTransformControls || isMovingLayer) return null;
    const ids = editor.targetIds;
    if (editor.layers.some(l => ids.includes(l.id) && l.locked) || !editor.activeLayer || !editor.isShown(editor.activeLayer)) return null;
    const b = editor.contentRect(...ids);
    return b && { x: b.x, y: b.y, w: b.width, h: b.height };
  });

  function startTransform(handle: string, box: Rect, from: Point): Gesture {
    const layerIds = editor.targetIds;
    const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    const reset = () => { transformDraft = null; };
    return {
      move: (p, e) => {
        const matrix = new DOMMatrix();
        if (handle === 'rotate') {
          let angle = (Math.atan2(p.y - center.y, p.x - center.x) - Math.atan2(from.y - center.y, from.x - center.x)) * 180 / Math.PI;
          if (e.shiftKey) angle = Math.round(angle / 15) * 15;
          matrix.translateSelf(center.x, center.y).rotateSelf(angle).translateSelf(-center.x, -center.y);
          transformDraft = { ...box, rotation: angle };
        } else {
          const left = handle.includes('l'), top = handle.includes('t'), right = handle.includes('r'), bottom = handle.includes('b');
          let sx = Math.max(1 / box.w, left ? (box.w - (p.x - from.x)) / box.w : right ? (box.w + p.x - from.x) / box.w : 1);
          let sy = Math.max(1 / box.h, top ? (box.h - (p.y - from.y)) / box.h : bottom ? (box.h + p.y - from.y) / box.h : 1);
          // Corners keep the proportions; Shift releases them.
          if (handle.length === 2 && !e.shiftKey) sx = sy = Math.max(sx, sy);
          const anchor = { x: left ? box.x + box.w : box.x, y: top ? box.y + box.h : box.y };
          matrix.translateSelf(anchor.x, anchor.y).scaleSelf(sx, sy).translateSelf(-anchor.x, -anchor.y);
          transformDraft = {
            x: anchor.x + (box.x - anchor.x) * sx, y: anchor.y + (box.y - anchor.y) * sy, w: box.w * sx, h: box.h * sy, rotation: 0,
          };
        }
        editor.layerPreview = { layerIds, matrix };
      },
      end: () => { editor.bakeLayerPreview('Transform'); reset(); },
      cancel: () => { editor.layerPreview = null; reset(); },
    };
  }

  // --- Selecting, cropping, text --------------------------------------------------

  function clickedAway() {
    if (editor.effectiveSelectionMode === 'replace') editor.deselect();
  }

  /** As in other editors, Shift adds to an existing selection, Alt takes away and both together intersect. */
  function heldMode(e: PointerEvent) {
    if (!editor.selection.mask) return null;
    return e.shiftKey && e.altKey ? 'intersect' : e.shiftKey ? 'add' : e.altKey ? 'subtract' : null;
  }

  /** Runs a selection gesture with the mode chosen by the keys held at its start. */
  function selecting(p: Point, e: PointerEvent, start: () => Gesture): Gesture {
    const held = heldMode(e);
    const mask = editor.selection.mask;
    const inside = mask && insideDocument(p) && mask.getContext('2d')!.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data[3] > 127;
    if (inside && !held && editor.selectionMode === 'replace') return startMoveSelection(p, editor.selection);
    editor.holdSelectionMode(held);
    const g = start();
    return {
      move: g.move,
      end: (at, ev) => { g.end?.(at, ev); editor.holdSelectionMode(null); },
      cancel: () => { g.cancel?.(); editor.holdSelectionMode(null); },
    };
  }

  function startMoveSelection(from: Point, selection: SelectionState): Gesture {
    let moved = false;
    return {
      move: (p) => {
        if (!moved && isClick(rectFrom(from, p))) return;
        moved = true;
        editor.moveSelectionFrom(selection, p.x - from.x, p.y - from.y);
      },
      end: () => { if (!moved) clickedAway(); },
      cancel: () => editor.restoreSelection(selection),
    };
  }

  function startMarquee(from: Point): Gesture {
    const adding = editor.effectiveSelectionMode !== editor.selectionMode;
    return {
      move: (p, e) => { marqueeDraft = rectFrom(from, p, e.shiftKey && !adding ? 1 : 0); },
      end: () => {
        const r = marqueeDraft;
        marqueeDraft = null;
        if (!r || isClick(r)) { clickedAway(); return; }
        if (editor.toolOptions.marquee.style === 'ellipse') editor.selectEllipse(r.x, r.y, r.w, r.h);
        else editor.selectRect(r.x, r.y, r.w, r.h);
      },
      cancel: () => { marqueeDraft = null; },
    };
  }

  function startLasso(from: Point): Gesture {
    lassoPoints = [from];
    return {
      move: (p) => { lassoPoints = [...lassoPoints, p]; },
      end: () => {
        const points = lassoPoints;
        lassoPoints = [];
        if (points.length > 2) editor.selectPolygon(points);
        else clickedAway();
      },
      cancel: () => { lassoPoints = []; },
    };
  }

  function addPolygonPoint(p: Point, e: PointerEvent) {
    const near = (q: Point) => Math.hypot(p.x - q.x, p.y - q.y) * scale < 8;
    if (!polygonOpen) {
      editor.holdSelectionMode(heldMode(e));
      polygonOpen = true;
      lassoPoints = [p];
      polygonHover = p;
    } else if (lassoPoints.length > 2 && near(lassoPoints[0])) {
      closePolygon();
    } else if (!near(lassoPoints[lassoPoints.length - 1])) {
      lassoPoints = [...lassoPoints, p];
    }
  }

  function closePolygon(select = true) {
    if (!polygonOpen) return;
    const points = lassoPoints;
    polygonOpen = false;
    lassoPoints = [];
    polygonHover = null;
    if (select && points.length > 2) editor.selectPolygon(points);
    else if (select) clickedAway();
    editor.holdSelectionMode(null);
  }

  $effect(() => { if (tool !== 'lasso' || editor.toolOptions.lasso.style !== 'polygon') untrack(() => closePolygon(false)); });

  /** White where the colour resembles the clicked one, or null when something else happened in the meantime. */
  async function similarArea(p: Point, options: { tolerance: number; contiguous: boolean; sampleAll: boolean }): Promise<HTMLCanvasElement | null> {
    let source = documentCanvas;
    if (!options.sampleAll) {
      const layer = editor.activeLayer, pixels = editor.getLayerCanvas(editor.activeLayerId);
      if (!layer || !pixels) { ui.notify('This layer has no pixels. Turn on "All Layers" to use the whole picture.', 'info'); return null; }
      source = makeCanvas(docWidth, docHeight);
      source.getContext('2d')!.drawImage(pixels, layer.x, layer.y);
    }
    if (!source) return null;
    const image = source.getContext('2d')!.getImageData(0, 0, docWidth, docHeight);
    try {
      const result = await runWorkerJob<{ width: number; height: number; maskData: ArrayBuffer }>('flood-fill', {
        imageData: { data: image.data.buffer, width: image.width, height: image.height },
        startX: Math.floor(p.x), startY: Math.floor(p.y), tolerance: options.tolerance, contiguous: options.contiguous,
      });
      if (result.width !== docWidth || result.height !== docHeight) return null;
      const mask = makeCanvas(result.width, result.height);
      mask.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(result.maskData), result.width, result.height), 0, 0);
      return mask;
    } catch (err) {
      console.error(err);
      ui.notify('The area could not be found.', 'error');
      return null;
    }
  }

  async function magicWand(p: Point, e: PointerEvent) {
    if (!insideDocument(p)) return;
    const held = heldMode(e);
    const area = await similarArea(p, editor.toolOptions['magic-wand']);
    if (!area) return;
    editor.holdSelectionMode(held);
    editor.applySelection('mask', area);
    editor.holdSelectionMode(null);
  }

  function startCrop(from: Point): Gesture {
    const r = editor.cropRect;
    const inside = editor.cropActive && from.x > r.x && from.x < r.x + r.w && from.y > r.y && from.y < r.y + r.h;
    if (inside) {
      return {
        move: (p) => {
          editor.cropRect = {
            ...r,
            x: Math.max(0, Math.min(docWidth - r.w, r.x + p.x - from.x)), y: Math.max(0, Math.min(docHeight - r.h, r.y + p.y - from.y)),
          };
        },
        cancel: () => { editor.cropRect = r; },
      };
    }
    const { lockAspect, aspectW, aspectH } = editor.toolOptions.crop;
    const start = { x: Math.max(0, Math.min(docWidth, from.x)), y: Math.max(0, Math.min(docHeight, from.y)) };
    return {
      move: (p) => {
        const to = { x: Math.max(0, Math.min(docWidth, p.x)), y: Math.max(0, Math.min(docHeight, p.y)) };
        let rect = rectFrom(start, to);
        if (lockAspect && aspectW > 0 && aspectH > 0) {
          // The largest rectangle of the chosen ratio that fits between the two points.
          const w = Math.min(rect.w, (rect.h * aspectW) / aspectH), h = (w * aspectH) / aspectW;
          rect = { x: to.x < start.x ? start.x - w : start.x, y: to.y < start.y ? start.y - h : start.y, w, h };
        }
        editor.cropActive = true;
        editor.cropRect = rect;
      },
      end: () => { if (isClick(editor.cropRect)) editor.cancelCrop(); },
      cancel: () => editor.cancelCrop(),
    };
  }

  const textStyle = (): TextStyle => editor.toolOptions.text as TextStyle;
  const textSize = $derived.by(() => {
    if (!textBox) return { w: 0, h: 0 };
    const style = textStyle();
    const content = measureText(textBox.text || 'Type here...', style, textBox.w);
    return { w: Math.max(textBox.w, content.w + style.fontSize * 0.5), h: Math.max(textBox.h, content.h) };
  });

  function textLayerAt(p: Point): Layer | undefined {
    return [...editor.layers].reverse().find(l => {
      if (!l.text || !editor.isShown(l)) return false;
      const at = textMatrix(l, l.text).inverse().transformPoint(p);
      const size = measureText(l.text.content, l.text.style, l.text.width);
      return at.x >= 0 && at.y >= 0 && at.x <= size.w && at.y <= size.h;
    });
  }

  function openText(layer: Layer) {
    if (!layer.text) return;
    commitText();
    editor.selectLayer(layer.id);
    if (editor.isLocked([layer.id])) return;
    editor.hiddenLayerId = layer.id;
    textBox = { x: 0, y: 0, w: layer.text.width, h: 0, text: layer.text.content, active: true, layerId: layer.id, matrix: textMatrix(layer, layer.text) };
  }

  $effect(() => {
    const id = editor.textRequest;
    if (!id) return;
    untrack(() => {
      editor.textRequest = null;
      const layer = editor.layers.find(l => l.id === id);
      if (layer) openText(layer);
    });
  });

  function startText(from: Point): Gesture {
    const existing = textLayerAt(from);
    const box = (r: Rect, active: boolean) => {
      textBox = { ...r, text: '', active, layerId: null, matrix: new DOMMatrix().translate(r.x, r.y) };
    };
    return {
      move: (p) => { if (!existing) box(rectFrom(from, p), false); },
      end: () => {
        if (existing) { openText(existing); return; }
        // No layer is hidden, but style changes belong to the text being typed and not to the active layer.
        editor.hiddenLayerId = '';
        box(textBox && !isClick(textBox) ? textBox : { ...from, w: 0, h: 0 }, true);
      },
      cancel: () => { textBox = null; },
    };
  }

  function closeText() {
    textBox = null;
    editor.hiddenLayerId = null;
  }

  function commitText() {
    const box = textBox;
    if (!box?.active) return;
    closeText();
    const style = { ...textStyle() };
    const old = box.layerId ? editor.layers.find(l => l.id === box.layerId)?.text : undefined;
    if (box.layerId && !old) return;
    if (old && old.content === box.text && JSON.stringify(old.style) === JSON.stringify(style)) return;
    editor.setText(box.layerId, { content: box.text, style, width: box.w }, box.matrix);
  }

  $effect(() => { if (textBox?.active) textInputEl?.focus(); });
  // Switching the tool finishes the text instead of leaving it open.
  $effect(() => { if (tool !== 'text') untrack(commitText); });

  // --- Pointer events ---------------------------------------------------------------

  function startPan(e: PointerEvent): Gesture {
    let last = { x: e.clientX, y: e.clientY };
    return {
      move: (_p, ev) => {
        editor.canvas = { ...editor.canvas, panX: editor.canvas.panX + ev.clientX - last.x, panY: editor.canvas.panY + ev.clientY - last.y };
        last = { x: ev.clientX, y: ev.clientY };
      },
    };
  }

  function startGesture(p: Point, e: PointerEvent): Gesture | null {
    if (e.button === 1 || (e.button === 0 && tool === 'hand')) return startPan(e);
    if (e.button !== 0) return null;
    switch (tool) {
      case 'move': {
        const handle = (e.target as HTMLElement).dataset?.handle;
        return handle && transformRect ? startTransform(handle, transformRect, p) : startMove(p, e);
      }
      case 'brush': case 'eraser': return startStroke(p);
      case 'clone': case 'healing': return startClone(p, e);
      case 'gradient': return startGradient(p);
      case 'bucket': paintBucket(p); return null;
      case 'shape': return startShape(p);
      case 'marquee': return selecting(p, e, () => startMarquee(p));
      case 'lasso':
        if (editor.toolOptions.lasso.style === 'polygon') { addPolygonPoint(p, e); return null; }
        return selecting(p, e, () => startLasso(p));
      case 'magic-wand': magicWand(p, e); return null;
      case 'crop': return startCrop(p);
      case 'text': return startText(p);
      case 'eyedropper': pickColor(p); return { move: pickColor };
      case 'zoom': {
        const at = fromCenter(e.clientX, e.clientY);
        editor.zoomAt(editor.nextZoom(e.altKey ? -1 : 1), at.x, at.y);
        return null;
      }
    }
    return null;
  }

  function readPinch() {
    const [a, b] = [...touches.values()];
    return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), center: fromCenter((a.x + b.x) / 2, (a.y + b.y) / 2) };
  }

  function onPointerDown(e: PointerEvent) {
    if (textBox?.active) { commitText(); return; }
    try { containerEl?.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        // The second finger turns whatever the first one started into zooming.
        gesture?.cancel?.();
        gesture = null;
        pinch = readPinch();
        return;
      }
    }
    if (gesture || pinch || healing) return;
    if (e.button === 1) e.preventDefault();
    gesture = startGesture(toDocument(e), e);
  }

  function onPointerMove(e: PointerEvent) {
    const at = fromCenter(e.clientX, e.clientY);
    pointer = at;
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) {
      const next = readPinch();
      editor.zoomAt(editor.canvas.zoom * (next.distance / pinch.distance), next.center.x, next.center.y);
      editor.canvas = {
        ...editor.canvas, panX: editor.canvas.panX + next.center.x - pinch.center.x, panY: editor.canvas.panY + next.center.y - pinch.center.y,
      };
      pinch = next;
      return;
    }
    if (polygonOpen) polygonHover = toDocument(e);
    gesture?.move?.(toDocument(e), e);
  }

  function onDblClick(e: MouseEvent) {
    if (polygonOpen) { closePolygon(); return; }
    if (tool !== 'move') return;
    const layer = textLayerAt(toDocument(e));
    if (layer) { editor.setActiveTool('text'); openText(layer); }
  }

  function onPointerUp(e: PointerEvent) {
    touches.delete(e.pointerId);
    if (pinch) { if (touches.size === 0) pinch = null; return; }
    const finished = gesture;
    gesture = null;
    if (e.type === 'pointercancel') finished?.cancel?.();
    else finished?.end?.(toDocument(e), e);
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : 1;
    if (e.ctrlKey || e.metaKey || tool === 'zoom') {
      const at = fromCenter(e.clientX, e.clientY);
      const delta = Math.max(-120, Math.min(120, e.deltaY * unit));
      editor.zoomAt(editor.canvas.zoom * Math.exp(-delta * 0.002), at.x, at.y);
      return;
    }
    const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY, 0] : [e.deltaX, e.deltaY];
    editor.canvas = { ...editor.canvas, panX: editor.canvas.panX - dx * unit, panY: editor.canvas.panY - dy * unit };
  }

  function onWindowKeydown(e: KeyboardEvent) {
    if (polygonOpen && ['Escape', 'Enter', 'Backspace', 'Delete'].includes(e.key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Enter') closePolygon();
      else if (e.key === 'Escape' || lassoPoints.length < 2) closePolygon(false);
      else lassoPoints = lassoPoints.slice(0, -1);
      return;
    }
    if (e.key !== 'Escape' || !gesture) return;
    e.stopImmediatePropagation();
    gesture.cancel?.();
    gesture = null;
  }

  const keepFromCanvas = (e: Event) => e.stopPropagation();

  // --- Files, menu, tab ---------------------------------------------------------------

  async function onDrop(e: DragEvent) {
    e.preventDefault();
    isDraggingOver = false;
    const file = e.dataTransfer?.files[0];
    if (file) await openFile(file);
  }

  function handleContextMenu(e: MouseEvent) {
    e.preventDefault();
    if (!gesture) ctxMenu = { x: e.clientX, y: e.clientY };
  }

  const canvasMenuItems = [
    { label: 'Fit to Screen', action: 'fit-screen', shortcut: 'Ctrl+0' },
    { label: 'Zoom In', action: 'zoom-in', shortcut: 'Ctrl+=' },
    { label: 'Zoom Out', action: 'zoom-out', shortcut: 'Ctrl+-' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Image Size...', action: 'image-size' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Rotate Left 90°', action: 'rotate-left' },
    { label: 'Rotate Right 90°', action: 'rotate-right' },
    { label: 'Flip Horizontal', action: 'flip-h' },
    { label: 'Flip Vertical', action: 'flip-v' },
    { label: '', action: '', type: 'separator' as const },
    { label: 'Add Layer', action: 'add-layer' },
    { label: 'Duplicate Layer', action: 'duplicate-layer' },
  ];

  async function handleTabDblClick() {
    const name = await modals.showInput({ title: 'Rename Project', value: editor.projectName, placeholder: 'Enter project name' });
    if (name !== null) editor.renameProject(name);
  }
</script>

<svelte:window onkeydowncapture={onWindowKeydown} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="canvas-workspace"
  ondragover={(e) => { e.preventDefault(); isDraggingOver = true; }}
  ondragleave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) isDraggingOver = false; }}
  ondrop={onDrop}
  role="application"
  aria-label="Canvas workspace"
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="document-tab" ondblclick={handleTabDblClick}>
    <span class="doc-name">{editor.projectName}{editor.projectModified ? ' *' : ''}</span>
    <span class="doc-info">@ {editor.canvas.fitToScreen ? '~' : ''}{editor.canvas.zoom.toFixed(1)}% ({docWidth}×{docHeight})</span>
    <button class="doc-close" title="Close Project" aria-label="Close Project" onclick={() => runAction('close')} ondblclick={keepFromCanvas}><X size={10} /></button>
  </div>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="canvas-area" bind:this={containerEl} bind:clientWidth={viewWidth} bind:clientHeight={viewHeight}
    style="cursor:{cursors[tool] ?? 'crosshair'}"
    onwheel={onWheel}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
    ondblclick={onDblClick}
    onpointerleave={() => { pointer = null; }}
    oncontextmenu={handleContextMenu}
  >
    {#if isDraggingOver}
      <div class="drop-overlay"><span>Drop image here</span></div>
    {/if}
    <div class="canvas-bg">
      <div class="canvas-transform" style="transform: translate({editor.canvas.panX}px, {editor.canvas.panY}px) scale({scale});">
        <canvas bind:this={canvasEl} class={['render-canvas', { pixelated: editor.canvas.zoom >= 200, 'size-changed': canvasSizeFlash }]}
          style="width: {docWidth}px; height: {docHeight}px;"></canvas>
        {#if ui.pixelGridOn && editor.canvas.zoom >= 800}
          <div class="pixel-grid" style="background-image:linear-gradient(to right, rgba(128,128,128,0.4) {1 / scale}px, transparent {1 / scale}px),linear-gradient(to bottom, rgba(128,128,128,0.4) {1 / scale}px, transparent {1 / scale}px);background-size:1px 1px;"></div>
        {/if}
      </div>
    </div>
    {#if transformDraft || transformRect}
      {const box = $derived(transformDraft ?? { ...transformRect!, rotation: 0 })}
      <div class="transform-box" style="{placeRect(box)}transform:rotate({box.rotation}deg);">
        {#each ['tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r'] as handle}
          <div class="transform-handle {handle}" data-handle={handle}></div>
        {/each}
        <div class="transform-rotate-handle" data-handle="rotate"></div>
      </div>
    {/if}
    {#if showCursor && pointer}
      <div class="cursor-preview" style="left:calc(50% + {pointer.x}px);top:calc(50% + {pointer.y}px);width:{brushOptions.size * scale}px;height:{brushOptions.size * scale}px;{brushOptions.shape === 'square' ? 'border-radius:0;' : ''}border-color:{maskEditIndicator ? 'rgba(180,130,255,0.9)' : tool === 'eraser' ? 'rgba(255,100,100,0.8)' : 'rgba(255,255,255,0.8)'};opacity:{Math.max(30, brushOptions.opacity)}%;"></div>
    {/if}
    {#if usesSource && editor.cloneSource}
      <div class="clone-source" style={place(editor.cloneSource.x, editor.cloneSource.y)}></div>
    {/if}
    {#if marqueeDraft}
      {@render outline(editor.toolOptions.marquee.style, marqueeDraft)}
    {/if}
    {#if editor.selection.bounds}
      {const b = $derived(editor.selection.bounds)}
      {#if editor.selection.type === 'rectangle' || editor.selection.type === 'ellipse'}
        {@render outline(editor.selection.type, { x: b.x, y: b.y, w: b.width, h: b.height })}
      {:else if editor.selection.type === 'lasso'}
        <svg class="selection-svg" style={placeRect({ x: 0, y: 0, w: docWidth, h: docHeight })}>
          <polygon points={editor.selection.points.map(p => `${p.x * scale},${p.y * scale}`).join(' ')} class="selection-border" />
        </svg>
      {:else}
        <canvas bind:this={maskOverlayEl} class="selection-mask-overlay" style={placeRect({ x: 0, y: 0, w: docWidth, h: docHeight })}></canvas>
      {/if}
    {/if}
    {#if lassoPoints.length > 1 || polygonOpen}
      <svg class="selection-svg" style="{placeRect({ x: 0, y: 0, w: docWidth, h: docHeight })}overflow:visible;">
        <polyline points={(polygonHover ? [...lassoPoints, polygonHover] : lassoPoints).map(p => `${p.x * scale},${p.y * scale}`).join(' ')} class="selection-border active" fill="none" />
      </svg>
    {/if}
    {#if editor.cropActive && editor.cropRect.w > 0 && editor.cropRect.h > 0}
      {const r = $derived(editor.cropRect)}
      <div class="crop-overlay" style="{placeRect(r)}cursor:move;">
        <div class="crop-actions" onpointerdown={keepFromCanvas}>
          <button class="crop-btn apply" onclick={() => editor.applyCrop()}>Apply</button>
          <button class="crop-btn cancel" onclick={() => editor.cancelCrop()}>Cancel</button>
        </div>
      </div>
      <div class="crop-dim-overlay" style="{placeRect({ x: 0, y: 0, w: docWidth, h: docHeight })}clip-path:path(evenodd,'M0 0H{docWidth * scale}V{docHeight * scale}H0ZM{r.x * scale} {r.y * scale}h{r.w * scale}v{r.h * scale}h{-r.w * scale}Z');"></div>
    {/if}
    {#if maskEditIndicator}
      <div class="mask-edit-controls" onpointerdown={keepFromCanvas}>
        <span class="mask-label">Editing Mask</span>
        <button class={['mask-mode-btn', { active: editor.maskEditMode === 'reveal' }]}
          onclick={() => editor.maskEditMode = 'reveal'}>
          Reveal
        </button>
        <button class={['mask-mode-btn', { active: editor.maskEditMode === 'hide' }]}
          onclick={() => editor.maskEditMode = 'hide'}>
          Hide
        </button>
      </div>
    {/if}
    {#if textBox}
      {const style = $derived(textStyle())}
      {const m = $derived(textBox.matrix)}
      <div class={['text-overlay', { 'vertical-text': style.vertical }]} onpointerdown={keepFromCanvas} onwheel={keepFromCanvas} oncontextmenu={keepFromCanvas}
        style="{textBox.active ? `${placeRect({ x: 0, y: 0, w: textSize.w, h: textSize.h })}transform-origin:1px 1px;transform:matrix(${m.a},${m.b},${m.c},${m.d},${m.e * scale},${m.f * scale});` : placeRect(textBox)}color:{style.color};font-size:{style.fontSize * scale}px;font-weight:{style.fontWeight};-webkit-text-stroke:{style.strokeWidth * scale}px {style.strokeColor};">
        {#if textBox.active}
          <textarea bind:this={textInputEl} class="text-input" aria-label="Text" wrap={textBox.w > 0 ? 'soft' : 'off'}
            style="font-family:'{style.fontFamily}';{style.italic ? 'font-style:italic;' : ''}{style.underline ? 'text-decoration:underline;' : ''}text-align:{style.align ?? 'left'};"
            value={textBox.text}
            oninput={(e) => { if (textBox) textBox = { ...textBox, text: e.currentTarget.value }; }}
            onkeydown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); } if (e.key === 'Escape') closeText(); }}
            placeholder="Type here..."></textarea>
        {/if}
      </div>
    {/if}
  </div>

  <div class="controls-bar"><CanvasControls /></div>
</div>

{#snippet outline(type: string, r: Rect)}
  {#if type === 'ellipse'}
    <svg class="selection-svg" style={placeRect(r)}>
      <ellipse cx="50%" cy="50%" rx="50%" ry="50%" class="selection-border" />
    </svg>
  {:else}
    <div class="selection-overlay" style={placeRect(r)}></div>
  {/if}
{/snippet}

{#if ctxMenu}
  <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={canvasMenuItems} onclose={() => ctxMenu = null} onaction={(action) => { ctxMenu = null; runAction(action); }} />
{/if}

<style>
  .canvas-workspace { flex: 1; display: flex; flex-direction: column; min-width: 0; background: var(--bg-app); position: relative; touch-action: none; }
  .document-tab { display: flex; align-items: center; gap: 6px; padding: 4px 12px; background: var(--bg-secondary); border-bottom: 1px solid var(--border); font-size: 11px; flex-shrink: 0; }
  .doc-name { color: var(--text-primary); font-weight: 500; }
  .doc-info { color: var(--text-muted); }
  .doc-close { display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 3px; color: var(--text-muted); margin-left: 4px; padding: 0; }
  .doc-close:hover { color: var(--text-primary); background: var(--bg-elevated); }
  .canvas-area { flex: 1; overflow: hidden; display: flex; align-items: center; justify-content: center; position: relative; }
  .canvas-bg { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at center, #1a1b24 0%, #0F1015 100%); }
  .canvas-transform { transform-origin: center center; flex-shrink: 0; position: relative; }
  .pixel-grid { position: absolute; inset: 0; pointer-events: none; }
  .render-canvas { display: block; box-shadow: 0 4px 32px rgba(0, 0, 0, 0.5); image-rendering: auto; }
  .render-canvas.pixelated { image-rendering: pixelated; image-rendering: crisp-edges; }
  @keyframes size-flash { 0% { box-shadow: 0 0 0 3px var(--accent); } 100% { box-shadow: 0 4px 32px rgba(0,0,0,0.5); } }
  .render-canvas.size-changed { animation: size-flash 0.5s ease; }
  .controls-bar { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); z-index: 10; }
  .drop-overlay { position: absolute; inset: 0; background: rgba(124, 92, 235, 0.2); border: 2px dashed var(--accent); display: flex; align-items: center; justify-content: center; z-index: 5; border-radius: var(--radius-lg); margin: 8px; }
  .drop-overlay span { font-size: 16px; font-weight: 600; color: var(--accent); }
  .text-overlay { position: absolute; box-sizing: content-box; margin: -1px 0 0 -1px; z-index: 31; border: 1px dashed var(--accent); background: rgba(0,0,0,0.3); pointer-events: auto; overflow: hidden; }
  .text-overlay.vertical-text { writing-mode: vertical-lr; text-orientation: upright; }
  .text-input { display: block; width: 100%; height: 100%; background: transparent; border: none; outline: none; color: inherit; font: inherit; resize: none; padding: 0; line-height: 1.2; overflow: hidden; paint-order: stroke fill; }
  .cursor-preview { position: absolute; border: 1.5px solid; border-radius: 50%; pointer-events: none; z-index: 30; transform: translate(-50%, -50%); transition: width 0.05s, height 0.05s; }
  .selection-svg { position: absolute; pointer-events: none; z-index: 25; }
  .selection-border { fill: none; stroke: rgba(255,255,255,0.8); stroke-width: 1.5; stroke-dasharray: 6 3; animation: marching-ants 0.5s linear infinite; }
  .selection-border.active { stroke-dasharray: none; }
  .selection-overlay { position: absolute; pointer-events: none; z-index: 25; border: 1.5px dashed rgba(255,255,255,0.8); background: rgba(124, 92, 235, 0.1); animation: marching-ants 0.5s linear infinite; }
  .selection-mask-overlay { position: absolute; pointer-events: none; z-index: 25; }
  .clone-source { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border: 1.5px solid rgba(255,255,255,0.8); border-radius: 50%; pointer-events: none; z-index: 29; }
  @keyframes marching-ants { to { border-color: rgba(255,255,255,0.4); } }
  .crop-overlay { position: absolute; pointer-events: auto; z-index: 25; border: 2px solid var(--accent); background: transparent; }
  .crop-dim-overlay { position: absolute; pointer-events: none; z-index: 24; background: rgba(0,0,0,0.5); }
  .crop-actions { position: absolute; bottom: -32px; left: 0; display: flex; gap: 4px; }
  .crop-btn { padding: 4px 12px; font-size: 11px; border-radius: 4px; font-weight: 500; }
  .crop-btn.apply { background: var(--accent); color: white; }
  .crop-btn.cancel { background: var(--bg-elevated); color: var(--text-secondary); border: 1px solid var(--border); }
  .transform-box { position: absolute; border: 1.5px solid var(--accent); pointer-events: auto; z-index: 28; cursor: move; }
  .transform-handle { position: absolute; width: 8px; height: 8px; background: white; border: 1.5px solid var(--accent); border-radius: 1px; }
  .transform-handle.tl { top: -4px; left: -4px; cursor: nw-resize; }
  .transform-handle.tr { top: -4px; right: -4px; cursor: ne-resize; }
  .transform-handle.bl { bottom: -4px; left: -4px; cursor: sw-resize; }
  .transform-handle.br { bottom: -4px; right: -4px; cursor: se-resize; }
  .transform-handle.t { top: -4px; left: 50%; margin-left: -4px; cursor: n-resize; }
  .transform-handle.b { bottom: -4px; left: 50%; margin-left: -4px; cursor: s-resize; }
  .transform-handle.l { left: -4px; top: 50%; margin-top: -4px; cursor: w-resize; }
  .transform-handle.r { right: -4px; top: 50%; margin-top: -4px; cursor: e-resize; }
  .transform-rotate-handle { position: absolute; top: -28px; left: 50%; margin-left: -6px; width: 12px; height: 12px; background: var(--accent); border-radius: 50%; cursor: grab; border: 2px solid white; }
  .mask-edit-controls {
    position: absolute;
    top: 40px;
    right: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: var(--shadow-md);
    z-index: 30;
  }
  .mask-label {
    font-size: 11px;
    color: var(--text-secondary);
    font-weight: 500;
  }
  .mask-mode-btn {
    padding: 3px 10px;
    font-size: 11px;
    border-radius: 4px;
    background: var(--bg-elevated);
    color: var(--text-muted);
    border: 1px solid var(--border);
  }
  .mask-mode-btn.active {
    background: var(--accent-dim);
    border-color: var(--accent);
    color: var(--accent);
  }
</style>
