<script lang="ts">
  import { editor } from '../../stores/editor.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
  import { setRenderCallback, markDirty } from '../../lib/rendering/renderScheduler';
  import { measureRender } from '../../lib/rendering/perfInstrument';
  import CanvasControls from './CanvasControls.svelte';
  import ContextMenu from './ContextMenu.svelte';
  import { X } from 'lucide-svelte';

  let canvasEl: HTMLCanvasElement | undefined = $state();
  let containerEl: HTMLDivElement | undefined = $state();
  let drawCanvas: HTMLCanvasElement | undefined = $state();
  let drawCtx: CanvasRenderingContext2D | undefined = $state();
  let isPanning = $state(false);
  let lastMouse = $state({ x: 0, y: 0 });
  let isDraggingOver = $state(false);
  let isPixelated = $derived(editor.canvas.zoom >= 200);
  let showPixelGrid = $derived(ui.pixelGridOn && editor.canvas.zoom >= 2000);
  let ctxMenu = $state<{ x: number; y: number } | null>(null);
  let mouseLocal = $state({ x: 0, y: 0 });
  let showCursor = $derived(editor.activeTool === 'brush' || editor.activeTool === 'eraser' || editor.activeTool === 'clone');
  let cursorSize = $derived((editor.toolOptions[editor.activeTool]?.size ?? 32) * (editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100));
  let canvasSizeFlash = $state(false);
  let prevCanvasWidth = $state(editor.canvas.width);
  let prevCanvasHeight = $state(editor.canvas.height);

  let isMoving = $state(false);
  let moveStart = $state({ x: 0, y: 0 });
  let moveLayerStart = $state({ x: 0, y: 0 });

  let isCropping = $state(false);
  let cropStart = $state({ x: 0, y: 0 });

  let isDrawing = $state(false);
  let lastDrawPoint = $state<{ x: number; y: number } | null>(null);

  let isCloning = $state(false);
  let cloneOffset = $state({ x: 0, y: 0 });

  let isShapeDrawing = $state(false);
  let shapeStart = $state({ x: 0, y: 0 });
  let shapeEnd = $state({ x: 0, y: 0 });
  let shapePreviewCanvas: HTMLCanvasElement | undefined = $state();

  let isTransforming = $state(false);
  let transformStart = $state({ x: 0, y: 0 });
  let transformOrig = $state({ x: 0, y: 0, w: 0, h: 0 });
  let transformHandle = $state<string | null>(null);

  let isLassoDrawing = $state(false);
  let lassoPoints = $state<{ x: number; y: number }[]>([]);

  const maskImageCache = new Map<string, HTMLImageElement>();

  let textInput = $state<{ x: number; y: number; w: number; h: number; text: string; active: boolean; isDrawing: boolean } | null>(null);
  let textStart = $state({ x: 0, y: 0 });

  let maskEditIndicator = $derived(editor.editingMaskLayerId !== null);

  const selectionMaskPixelCache = new Map<string, { data: Uint8ClampedArray; width: number; height: number }>();

  function isPointInSelection(x: number, y: number): boolean {
    const sel = editor.selection;
    if (!sel.type || sel.type === 'none') return true;
    if (sel.bounds) {
      if (x < sel.bounds.x || x > sel.bounds.x + sel.bounds.width ||
          y < sel.bounds.y || y > sel.bounds.y + sel.bounds.height) {
        return false;
      }
    }
    if (sel.maskDataUrl) {
      const cached = selectionMaskPixelCache.get(sel.maskDataUrl);
      if (cached) {
        const px = Math.round(x - (sel.bounds?.x ?? 0));
        const py = Math.round(y - (sel.bounds?.y ?? 0));
        if (px >= 0 && px < cached.width && py >= 0 && py < cached.height) {
          return cached.data[(py * cached.width + px) * 4 + 3] > 127;
        }
        return false;
      }
      if (!selectionMaskPixelCache.has(sel.maskDataUrl + '_loading')) {
        selectionMaskPixelCache.set(sel.maskDataUrl + '_loading', null as any);
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          const id = ctx.getImageData(0, 0, c.width, c.height);
          selectionMaskPixelCache.set(sel.maskDataUrl!, { data: id.data, width: c.width, height: c.height });
          selectionMaskPixelCache.delete(sel.maskDataUrl! + '_loading');
        };
        img.src = sel.maskDataUrl;
      }
      return true;
    }
    return true;
  }

  function ensureDrawCanvas() {
    if (editor.editingMaskLayerId && editor.maskCanvasEl) {
      drawCanvas = editor.maskCanvasEl;
      drawCtx = drawCanvas.getContext('2d')!;
      return drawCtx;
    }
    const activeId = editor.activeLayerId;
    if (!activeId) return null;
    
    const w = editor.canvas.width;
    const h = editor.canvas.height;
    const c = editor.ensureLayerCanvas(activeId, w, h);
    
    drawCanvas = c;
    drawCtx = c.getContext('2d')!;
    return drawCtx;
  }

  $effect(() => {
    const _ = [editor.canvas.width, editor.canvas.height, editor.canvas.background, editor.canvasImage, editor.layers, editor.canvas.zoom, editor.canvas.panX, editor.canvas.panY, showPixelGrid, editor.contextOpacity, editor.contextBlendMode];
    ensureDrawCanvas();
    markDirty();
  });

  $effect(() => {
    setRenderCallback(() => {
      ensureDrawCanvas();
      measureRender(() => renderCanvas());
    });
  });

  $effect(() => {
    const w = editor.canvas.width;
    const h = editor.canvas.height;
    if (w !== prevCanvasWidth || h !== prevCanvasHeight) {
      canvasSizeFlash = true;
      setTimeout(() => { canvasSizeFlash = false; }, 500);
      prevCanvasWidth = w;
      prevCanvasHeight = h;
    }
  });

  function drawPixelGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.4)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= w; x++) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  // NOTE: This function renders directly using Canvas2D API.
  // The renderer abstraction in src/lib/rendering/ is architecture infrastructure
  // for future WebGL2/GPU acceleration. It is not currently used by the application.
  // If migrating to the abstraction, replace this function with:
  //   const renderer = createRenderer('auto');
  //   renderer.initialize(canvasEl);
  //   renderer.render({ ... });
  function renderCanvas() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    if (canvasEl.width !== editor.canvas.width || canvasEl.height !== editor.canvas.height) {
      canvasEl.width = editor.canvas.width;
      canvasEl.height = editor.canvas.height;
    }
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

    const bg = editor.canvas.background;
    if (bg === 'transparent') {
      drawCheckerboard(ctx, canvasEl.width, canvasEl.height);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
    }

    const blendMap: Record<string, GlobalCompositeOperation> = {
      'Normal': 'source-over',
      'Multiply': 'multiply',
      'Screen': 'screen',
      'Overlay': 'overlay',
      'Darken': 'darken',
      'Lighten': 'lighten',
      'Color Dodge': 'color-dodge',
      'Color Burn': 'color-burn',
      'Hard Light': 'hard-light',
      'Soft Light': 'soft-light',
      'Difference': 'difference',
      'Exclusion': 'exclusion',
      'Hue': 'hue',
      'Saturation': 'saturation',
      'Color': 'color',
      'Luminosity': 'luminosity',
    };

    for (const layer of editor.layers) {
      if (!layer.visible) continue;

      ctx.save();
      ctx.globalAlpha = layer.opacity / 100;
      ctx.globalCompositeOperation = blendMap[layer.blendMode] || 'source-over';

      if (layer.adjustments) {
        const adj = layer.adjustments;
        const filters: string[] = [];
        if (adj.brightness !== 0) filters.push(`brightness(${100 + adj.brightness}%)`);
        if (adj.contrast !== 0) filters.push(`contrast(${100 + adj.contrast}%)`);
        if ((adj.hue ?? 0) !== 0) filters.push(`hue-rotate(${adj.hue}deg)`);
        if (adj.saturation !== 0) filters.push(`saturate(${100 + adj.saturation}%)`);
        if ((adj.lightness ?? 0) !== 0) filters.push(`brightness(${100 + adj.lightness}%)`);
        if (adj.exposure !== 0) filters.push(`brightness(${100 + adj.exposure * 50}%)`);
        if (adj.grayscale) filters.push('grayscale(100%)');
        if (adj.invert) filters.push('invert(100%)');
        if (adj.levels) {
          const black = adj.levels.inputBlack / 255;
          const white = adj.levels.inputWhite / 255;
          const mid = adj.levels.inputMid / 255;
          const range = Math.max(white - black, 0.01);
          const b = (-black / range) * 100;
          const c = (1 / range - 1) * 100;
          const gamma = mid === 0.5 ? 1 : Math.log(0.5) / Math.log(mid);
          filters.push(`brightness(${100 + b + (gamma - 1) * 20}%)`);
          if (c > 0) filters.push(`contrast(${100 + c}%)`);
        }
        if (adj.curves?.points && adj.curves.points.length >= 2) {
          const pts = adj.curves.points;
          const avgY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          if (Math.abs(avgY - 0.5) > 0.02) {
            filters.push(`brightness(${Math.round(avgY * 200)}%)`);
          }
        }
        if (filters.length > 0) ctx.filter = filters.join(' ');
      }

      const lx = layer.x ?? 0;
      const ly = layer.y ?? 0;

      const layerCanvas = editor.getLayerCanvas(layer.id);
      if (layerCanvas) {
        ctx.drawImage(layerCanvas, lx, ly);
      }

      if (layer.mask?.enabled && layer.mask.imageData) {
        let maskImg = maskImageCache.get(layer.mask.imageData);
        if (!maskImg) {
          maskImg = new Image();
          maskImg.src = layer.mask.imageData;
          maskImageCache.set(layer.mask.imageData, maskImg);
        }
        if (maskImg.complete && maskImg.naturalWidth > 0) {
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(maskImg, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      ctx.restore();
    }

    if (showPixelGrid && canvasEl) {
      drawPixelGrid(ctx, canvasEl.width, canvasEl.height);
    }

    editor.mainCanvas = canvasEl;
  }

  function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const size = 8;
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#cccccc' : '#999999';
        ctx.fillRect(x, y, size, size);
      }
    }
  }

  function screenToCanvas(clientX: number, clientY: number): { x: number; y: number } {
    if (!containerEl) return { x: 0, y: 0 };
    const rect = containerEl.getBoundingClientRect();
    const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100;
    const cx = (clientX - rect.left - rect.width / 2) / zoom - editor.canvas.panX / zoom + editor.canvas.width / 2;
    const cy = (clientY - rect.top - rect.height / 2) / zoom - editor.canvas.panY / zoom + editor.canvas.height / 2;
    return { x: cx, y: cy };
  }

  function drawBrushStroke(x0: number, y0: number, x1: number, y1: number) {
    if (!isPointInSelection(x0, y0) && !isPointInSelection(x1, y1)) return;
    const ctx = ensureDrawCanvas();
    if (!ctx) return;
    const opts = editor.toolOptions.brush;
    const tool = editor.activeTool;
    const isEraser = tool === 'eraser';
    const isMaskEditing = editor.editingMaskLayerId !== null;
    const size = isEraser ? editor.toolOptions.eraser.size : opts.size;
    const opacity = (isEraser ? editor.toolOptions.eraser.opacity : opts.opacity) / 100;
    const hardness = (isEraser ? editor.toolOptions.eraser.hardness : opts.hardness) / 100;

    const dist = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2);
    const step = Math.max(1, size * 0.1);
    const steps = Math.ceil(dist / step);

    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 1 : i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;

      if (!isPointInSelection(x, y)) continue;

      ctx.save();
      if (isMaskEditing) {
        if (isEraser) {
          ctx.fillStyle = 'rgba(0,0,0,1)';
        } else if (editor.maskEditMode === 'hide') {
          ctx.fillStyle = 'rgba(0,0,0,1)';
        } else {
          ctx.fillStyle = 'rgba(255,255,255,1)';
        }
        const radius = size / 2;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        if (hardness >= 0.95) {
          gradient.addColorStop(0, ctx.fillStyle);
          gradient.addColorStop(1, ctx.fillStyle);
        } else {
          const hardEdge = Math.max(0, 1 - (1 - hardness) * 2);
          gradient.addColorStop(0, ctx.fillStyle);
          gradient.addColorStop(hardEdge, ctx.fillStyle);
          gradient.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = gradient;
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (isEraser) {
          ctx.globalCompositeOperation = 'destination-out';
        } else {
          ctx.globalCompositeOperation = 'source-over';
        }

        const radius = size / 2;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        const alpha = opacity;
        if (hardness >= 0.95) {
          gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
          gradient.addColorStop(1, `rgba(0,0,0,${alpha})`);
        } else {
          const hardEdge = Math.max(0, 1 - (1 - hardness) * 2);
          gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
          gradient.addColorStop(hardEdge, `rgba(0,0,0,${alpha})`);
          gradient.addColorStop(1, `rgba(0,0,0,0)`);
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        if (!isEraser) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = editor.fgColor;
          const colorGradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
          if (hardness >= 0.95) {
            colorGradient.addColorStop(0, `${editor.fgColor}`);
            colorGradient.addColorStop(1, `${editor.fgColor}`);
          } else {
            const hex = editor.fgColor;
            const hardEdge = Math.max(0, 1 - (1 - hardness) * 2);
            colorGradient.addColorStop(0, `${hex}`);
            colorGradient.addColorStop(hardEdge, `${hex}`);
            colorGradient.addColorStop(1, `${hex}00`);
          }
          ctx.fillStyle = colorGradient;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    markDirty();
  }

  function drawCloneStamp(x: number, y: number) {
    if (!isPointInSelection(x, y)) return;
    const ctx = ensureDrawCanvas();
    if (!ctx) return;
    const srcX = x - cloneOffset.x;
    const srcY = y - cloneOffset.y;
    const size = editor.toolOptions.brush.size;

    if (canvasEl) {
      const srcData = canvasEl.getContext('2d')!.getImageData(Math.max(0, Math.round(srcX - size / 2)), Math.max(0, Math.round(srcY - size / 2)), size, size);
      ctx.putImageData(srcData, Math.round(x - size / 2), Math.round(y - size / 2));
    }
    markDirty();
  }

  function drawShapePreview() {
    if (!shapePreviewCanvas) {
      shapePreviewCanvas = document.createElement('canvas');
    }
    shapePreviewCanvas.width = editor.canvas.width;
    shapePreviewCanvas.height = editor.canvas.height;
    const ctx = shapePreviewCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, shapePreviewCanvas.width, shapePreviewCanvas.height);

    const opts = editor.toolOptions.shape;
    const x = Math.min(shapeStart.x, shapeEnd.x);
    const y = Math.min(shapeStart.y, shapeEnd.y);
    const w = Math.abs(shapeEnd.x - shapeStart.x);
    const h = Math.abs(shapeEnd.y - shapeStart.y);

    ctx.save();
    ctx.fillStyle = opts.fill;
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = opts.strokeWidth;

    switch (opts.shapeType) {
      case 'rectangle':
        ctx.fillRect(x, y, w, h);
        if (opts.strokeWidth > 0) ctx.strokeRect(x, y, w, h);
        break;
      case 'ellipse':
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (opts.strokeWidth > 0) ctx.stroke();
        break;
      case 'line':
        ctx.beginPath();
        ctx.moveTo(shapeStart.x, shapeStart.y);
        ctx.lineTo(shapeEnd.x, shapeEnd.y);
        if (opts.strokeWidth > 0) ctx.stroke();
        break;
    }
    ctx.restore();
  }

  function commitShape() {
    const ctx = ensureDrawCanvas();
    if (!ctx) return;
    const opts = editor.toolOptions.shape;
    const x = Math.min(shapeStart.x, shapeEnd.x);
    const y = Math.min(shapeStart.y, shapeEnd.y);
    const w = Math.abs(shapeEnd.x - shapeStart.x);
    const h = Math.abs(shapeEnd.y - shapeStart.y);

    ctx.save();
    ctx.fillStyle = opts.fill;
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = opts.strokeWidth;

    switch (opts.shapeType) {
      case 'rectangle':
        ctx.fillRect(x, y, w, h);
        if (opts.strokeWidth > 0) ctx.strokeRect(x, y, w, h);
        break;
      case 'ellipse':
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (opts.strokeWidth > 0) ctx.stroke();
        break;
      case 'line':
        ctx.beginPath();
        ctx.moveTo(shapeStart.x, shapeStart.y);
        ctx.lineTo(shapeEnd.x, shapeEnd.y);
        if (opts.strokeWidth > 0) ctx.stroke();
        break;
    }
    ctx.restore();

    editor.pushHistory();
    markDirty();
  }

  function onWheel(e: WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (e.deltaY < 0) editor.zoomIn();
      else editor.zoomOut();
    } else if (editor.activeTool === 'hand') {
      editor.canvas = { ...editor.canvas, panX: editor.canvas.panX - e.deltaX, panY: editor.canvas.panY - e.deltaY };
    }
  }

  function onMouseDown(e: PointerEvent) {
    (e.target as HTMLElement)?.setPointerCapture?.(e.pointerId);
    if (editor.activeTool === 'hand' || e.button === 1) {
      isPanning = true;
      lastMouse = { x: e.clientX, y: e.clientY };
      return;
    }

    if (editor.transformActive && e.button === 0) {
      const target = e.target as HTMLElement;
      const handle = target.dataset?.handle;
      if (handle) {
        isTransforming = true;
        transformStart = { x: e.clientX, y: e.clientY };
        const ts = editor.transformState!;
        transformOrig = { x: ts.x, y: ts.y, w: ts.width, h: ts.height };
        transformHandle = handle;
        e.stopPropagation();
        return;
      }
    }

    if (e.button !== 0) return;
    const pos = screenToCanvas(e.clientX, e.clientY);

    if (editor.activeTool === 'move' && e.button === 0) {
      isMoving = true;
      moveStart = pos;
      const layer = editor.layers.find(l => l.id === editor.activeLayerId);
      moveLayerStart = { x: layer?.x ?? 0, y: layer?.y ?? 0 };
      editor.pushHistory();
      return;
    }

    if (editor.activeTool === 'crop' && e.button === 0) {
      isCropping = true;
      cropStart = pos;
      editor.cropActive = true;
      editor.cropRect = { x: pos.x, y: pos.y, w: 0, h: 0 };
      return;
    }

    if (editor.activeTool === 'eyedropper' && e.button === 0) {
      if (canvasEl) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) {
          const pixel = ctx.getImageData(Math.round(pos.x), Math.round(pos.y), 1, 1).data;
          const hex = '#' + [pixel[0], pixel[1], pixel[2]].map(c => c.toString(16).padStart(2, '0')).join('');
          editor.fgColor = hex;
        }
      }
      return;
    }

    if (editor.activeTool === 'brush' || editor.activeTool === 'eraser') {
      isDrawing = true;
      lastDrawPoint = pos;
      drawBrushStroke(pos.x, pos.y, pos.x, pos.y);
      return;
    }

    if (editor.activeTool === 'clone' && e.button === 0) {
      if (e.altKey) {
        const pos2 = screenToCanvas(e.clientX, e.clientY);
        editor.cloneSource = { x: pos2.x, y: pos2.y };
        return;
      }
      if (editor.cloneSource) {
        isCloning = true;
        const pos2 = screenToCanvas(e.clientX, e.clientY);
        cloneOffset = { x: pos2.x - editor.cloneSource.x, y: pos2.y - editor.cloneSource.y };
        lastDrawPoint = pos2;
        drawCloneStamp(pos2.x, pos2.y);
        return;
      }
    }

    if (editor.activeTool === 'shape') {
      editor.pushHistory();
      isShapeDrawing = true;
      shapeStart = pos;
      shapeEnd = pos;
      return;
    }

    if (editor.activeTool === 'text') {
      if (textInput?.active) { commitText(); return; }
      textStart = pos;
      textInput = { x: pos.x, y: pos.y, w: 0, h: 0, text: '', active: true, isDrawing: true };
      return;
    }

    if (editor.activeTool === 'lasso' && e.button === 0) {
      isLassoDrawing = true;
      lassoPoints = [pos];
      return;
    }

    if (editor.activeTool === 'magic-wand' && e.button === 0) {
      magicWandSelect(Math.round(pos.x), Math.round(pos.y));
      return;
    }

    if (editor.activeTool === 'marquee') {
      editor.selectionRect = { x: pos.x, y: pos.y, w: 0, h: 0 };
      isShapeDrawing = true;
      shapeStart = pos;
      shapeEnd = pos;
      return;
    }
  }

  function onMouseMove(e: PointerEvent) {
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      mouseLocal = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    if (isPanning) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      editor.canvas = { ...editor.canvas, panX: editor.canvas.panX + dx, panY: editor.canvas.panY + dy };
      lastMouse = { x: e.clientX, y: e.clientY };
      return;
    }

    const pos = screenToCanvas(e.clientX, e.clientY);

    if (isTransforming && editor.transformActive && editor.transformState) {
      const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100;
      const dx = (e.clientX - transformStart.x) / zoom;
      const dy = (e.clientY - transformStart.y) / zoom;
      const ts = { ...editor.transformState };

      if (transformHandle === 'move') {
        ts.x = transformOrig.x + dx;
        ts.y = transformOrig.y + dy;
      } else if (transformHandle === 'br') {
        ts.width = Math.max(10, transformOrig.w + dx);
        ts.height = Math.max(10, transformOrig.h + dy);
      } else if (transformHandle === 'tl') {
        ts.x = transformOrig.x + dx;
        ts.y = transformOrig.y + dy;
        ts.width = Math.max(10, transformOrig.w - dx);
        ts.height = Math.max(10, transformOrig.h - dy);
      } else if (transformHandle === 'rotate') {
        const cx = transformOrig.x + transformOrig.w / 2;
        const cy = transformOrig.y + transformOrig.h / 2;
        const angle = Math.atan2(e.clientY - (cy * zoom + 50), e.clientX - (cx * zoom + 50));
        ts.rotation = Math.round((angle * 180) / Math.PI + 90);
      }

      editor.transformState = ts;
      return;
    }

    if (isMoving && editor.activeTool === 'move') {
      const dx = pos.x - moveStart.x;
      const dy = pos.y - moveStart.y;
      const newX = Math.round(moveLayerStart.x + dx);
      const newY = Math.round(moveLayerStart.y + dy);
      editor.layers = editor.layers.map(l =>
        l.id === editor.activeLayerId ? { ...l, x: newX, y: newY } : l
      );
      return;
    }

    if (isCropping) {
      const opts = editor.toolOptions.crop;
      let w = pos.x - cropStart.x;
      let h = pos.y - cropStart.y;
      if (opts.lockAspect && opts.aspectW && opts.aspectH) {
        const aspect = opts.aspectW / opts.aspectH;
        h = w / aspect;
      }
      editor.cropRect = {
        x: Math.min(cropStart.x, cropStart.x + w),
        y: Math.min(cropStart.y, cropStart.y + h),
        w: Math.abs(w),
        h: Math.abs(h),
      };
      return;
    }

    if (editor.activeTool === 'eyedropper' && e.buttons === 1) {
      if (canvasEl) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) {
          const px = Math.round(pos.x);
          const py = Math.round(pos.y);
          if (px >= 0 && px < canvasEl.width && py >= 0 && py < canvasEl.height) {
            const pixel = ctx.getImageData(px, py, 1, 1).data;
            const hex = '#' + [pixel[0], pixel[1], pixel[2]].map(c => c.toString(16).padStart(2, '0')).join('');
            editor.fgColor = hex;
          }
        }
      }
    }

    if (isLassoDrawing && editor.activeTool === 'lasso') {
      lassoPoints = [...lassoPoints, pos];
      return;
    }

    if (isDrawing && (editor.activeTool === 'brush' || editor.activeTool === 'eraser')) {
      if (lastDrawPoint) {
        drawBrushStroke(lastDrawPoint.x, lastDrawPoint.y, pos.x, pos.y);
      }
      lastDrawPoint = pos;
      return;
    }

    if (isCloning && editor.activeTool === 'clone') {
      if (lastDrawPoint) {
        drawCloneStamp(pos.x, pos.y);
      }
      lastDrawPoint = pos;
      return;
    }

    if (isShapeDrawing && editor.activeTool === 'shape') {
      shapeEnd = pos;
      drawShapePreview();
      markDirty();
      if (drawCanvas && shapePreviewCanvas) {
        const ctx = drawCanvas.getContext('2d')!;
        ctx.drawImage(shapePreviewCanvas, 0, 0);
        markDirty();
      }
      return;
    }

    if (isShapeDrawing && editor.activeTool === 'marquee') {
      shapeEnd = pos;
      editor.selectionRect = {
        x: Math.min(shapeStart.x, shapeEnd.x),
        y: Math.min(shapeStart.y, shapeEnd.y),
        w: Math.abs(shapeEnd.x - shapeStart.x),
        h: Math.abs(shapeEnd.y - shapeStart.y),
      };
      return;
    }

    if (textInput?.isDrawing) {
      textInput = { ...textInput, w: pos.x - textStart.x, h: pos.y - textStart.y };
    }
  }

  function onMouseUp(e?: PointerEvent) {
    if (e) (e.target as HTMLElement)?.releasePointerCapture?.(e.pointerId);
    if (isPanning) { isPanning = false; return; }

    if (isTransforming) {
      isTransforming = false;
      transformHandle = null;
      return;
    }

    if (isMoving) {
      isMoving = false;
      return;
    }

    if (isCropping) {
      isCropping = false;
      return;
    }

    if (isDrawing) {
      isDrawing = false;
      lastDrawPoint = null;
      if (editor.editingMaskLayerId && editor.maskCanvasEl) {
        const layerIdx = editor.layers.findIndex(l => l.id === editor.editingMaskLayerId);
        if (layerIdx >= 0) {
          const dataUrl = editor.maskCanvasEl.toDataURL('image/png');
          editor.layers = editor.layers.map((l, i) => i === layerIdx ? {
            ...l,
            mask: { ...l.mask!, imageData: dataUrl },
          } : l);
        }
      }
      editor.pushHistory();
      markDirty();
      return;
    }

    if (isCloning) {
      isCloning = false;
      lastDrawPoint = null;
      editor.pushHistory();
      return;
    }

    if (isLassoDrawing) {
      isLassoDrawing = false;
      if (lassoPoints.length > 2) {
        commitLassoSelection();
      }
      lassoPoints = [];
      return;
    }

    if (isShapeDrawing && editor.activeTool === 'shape') {
      isShapeDrawing = false;
      if (drawCanvas && shapePreviewCanvas) {
        const ctx = drawCanvas.getContext('2d')!;
        ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
        commitShape();
      }
      isShapeDrawing = false;
      shapePreviewCanvas = undefined;
      return;
    }

    if (isShapeDrawing && editor.activeTool === 'marquee') {
      isShapeDrawing = false;
      return;
    }

    if (textInput?.isDrawing) {
      textInput = { ...textInput, isDrawing: false };
    }
  }

  function commitText() {
    if (textInput && textInput.text.trim()) {
      const opts = editor.toolOptions.text;
      const ctx = ensureDrawCanvas();
      if (!ctx) return;
      const x = textInput.w >= 0 ? textInput.x : textInput.x + textInput.w;
      const y = textInput.h >= 0 ? textInput.y : textInput.y + textInput.h;
      const w = Math.abs(textInput.w) || 200;
      const fontStyle = `${opts.italic ? 'italic ' : ''}${opts.fontWeight} ${opts.fontSize}px "${opts.fontFamily}"`;
      ctx.font = fontStyle;
      ctx.textBaseline = 'top';

      if (opts.strokeWidth > 0) {
        ctx.strokeStyle = opts.strokeColor;
        ctx.lineWidth = opts.strokeWidth;
        if (opts.vertical) {
          const chars = textInput.text.split('');
          let yOff = 0;
          for (const ch of chars) { ctx.strokeText(ch, x, y + yOff, w); yOff += opts.fontSize * 1.2; }
        } else {
          ctx.strokeText(textInput.text, x, y, w);
        }
      }

      ctx.fillStyle = opts.color;
      if (opts.vertical) {
        const chars = textInput.text.split('');
        let yOff = 0;
        for (const ch of chars) { ctx.fillText(ch, x, y + yOff, w); yOff += opts.fontSize * 1.2; }
      } else {
        ctx.fillText(textInput.text, x, y, w);
      }

      editor.pushHistory();
      markDirty();
    }
    textInput = null;
  }

  function commitLassoSelection() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of lassoPoints) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    const w = Math.ceil(maxX - minX);
    const h = Math.ceil(maxY - minY);
    if (w <= 0 || h <= 0) return;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = editor.canvas.width;
    maskCanvas.height = editor.canvas.height;
    const mCtx = maskCanvas.getContext('2d')!;
    mCtx.fillStyle = 'black';
    mCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    mCtx.fillStyle = 'white';
    mCtx.beginPath();
    mCtx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
    for (const p of lassoPoints) {
      mCtx.lineTo(p.x, p.y);
    }
    mCtx.closePath();
    mCtx.fill();

    editor.applyNewSelection(
      'lasso',
      { x: minX, y: minY, width: w, height: h },
      maskCanvas.toDataURL(),
      [...lassoPoints]
    );
  }

  function magicWandSelect(startX: number, startY: number) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const imageData = ctx.getImageData(0, 0, canvasEl.width, canvasEl.height);
    const d = imageData.data;
    const w = canvasEl.width;
    const h = canvasEl.height;

    const tolerance = 32;
    const startIdx = (startY * w + startX) * 4;
    const sr = d[startIdx], sg = d[startIdx + 1], sb = d[startIdx + 2];

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    const mCtx = maskCanvas.getContext('2d')!;
    const maskData = mCtx.createImageData(w, h);
    const md = maskData.data;

    const visited = new Uint8Array(w * h);
    const queue = [startX + startY * w];
    visited[startX + startY * w] = 1;

    while (queue.length > 0) {
      const idx = queue.shift()!;
      const di = idx * 4;

      const dr = Math.abs(d[di] - sr);
      const dg = Math.abs(d[di + 1] - sg);
      const db = Math.abs(d[di + 2] - sb);

      if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
        md[di] = 255; md[di + 1] = 255; md[di + 2] = 255; md[di + 3] = 255;

        const neighbors = [idx - 1, idx + 1, idx - w, idx + w];
        for (const n of neighbors) {
          if (n >= 0 && n < w * h && !visited[n]) {
            visited[n] = 1;
            queue.push(n);
          }
        }
      }
    }

    mCtx.putImageData(maskData, 0, 0);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (md[(y * w + x) * 4] > 0) {
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
      }
    }

    if (maxX >= minX && maxY >= minY) {
      editor.applyNewSelection(
        'magic-wand',
        { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
        maskCanvas.toDataURL(),
        []
      );
    }
  }

  function applyCrop() {
    const r = editor.cropRect;
    if (r.w > 0 && r.h > 0) {
      editor.pushHistory();
      const cropW = Math.round(r.w);
      const cropH = Math.round(r.h);
      for (const layer of editor.layers) {
        const lc = editor.getLayerCanvas(layer.id);
        if (!lc) continue;
        const newC = document.createElement('canvas');
        newC.width = cropW;
        newC.height = cropH;
        newC.getContext('2d')!.drawImage(lc, -Math.round(r.x), -Math.round(r.y));
        editor.setLayerCanvas(layer.id, newC);
      }
      if (editor.canvasImage) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = cropW;
        tempCanvas.height = cropH;
        const tCtx = tempCanvas.getContext('2d')!;
        tCtx.drawImage(editor.canvasImage, -Math.round(r.x), -Math.round(r.y));
        const newImg = new Image();
        newImg.onload = () => { editor.canvasImage = newImg; };
        newImg.src = tempCanvas.toDataURL();
      }
      editor.canvas = { ...editor.canvas, width: cropW, height: cropH };
    }
    editor.cropActive = false;
    editor.cropRect = { x: 0, y: 0, w: 0, h: 0 };
    markDirty();
  }

  function cancelCrop() {
    editor.cropActive = false;
    editor.cropRect = { x: 0, y: 0, w: 0, h: 0 };
    markDirty();
  }

  function onDragOver(e: DragEvent) { e.preventDefault(); isDraggingOver = true; }
  function onDragLeave() { isDraggingOver = false; }
  async function onDrop(e: DragEvent) {
    e.preventDefault(); isDraggingOver = false;
    const file = e.dataTransfer?.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const { loadImageFromFile } = await import('../../services/imageUtils');
    const img = await loadImageFromFile(file);
    editor.setProject(file.name, img.naturalWidth, img.naturalHeight, '#ffffff');
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    const image = new Image(); image.src = canvas.toDataURL();
    editor.canvasImage = image;
  }

  function handleContextMenu(e: MouseEvent) { e.preventDefault(); ctxMenu = { x: e.clientX, y: e.clientY }; }

  function handleCtxAction(action: string) {
    ctxMenu = null;
    switch (action) {
      case 'rotate-left': editor.rotateCanvas(-90); break;
      case 'rotate-right': editor.rotateCanvas(90); break;
      case 'flip-h': editor.flipCanvas(true); break;
      case 'flip-v': editor.flipCanvas(false); break;
      case 'fit': editor.fitToScreen(); break;
      case 'zoom-in': editor.zoomIn(); break;
      case 'zoom-out': editor.zoomOut(); break;
      case 'image-size': modals.imageSizeOpen = true; break;
      case 'add-layer': editor.addLayer(); break;
      case 'duplicate': editor.duplicateLayer(editor.activeLayerId); break;
    }
  }

  const canvasMenuItems = [
    { label: 'Fit to Screen', action: 'fit', shortcut: 'Ctrl+0' },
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
    { label: 'Duplicate Layer', action: 'duplicate' },
  ];

  async function handleTabDblClick() {
    const name = await modals.showInput({ title: 'Rename Project', value: editor.projectName, placeholder: 'Enter project name' });
    if (name !== null && name.trim()) editor.projectName = name.trim();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="canvas-workspace"
  onwheel={onWheel}
  onpointerdown={onMouseDown}
  onpointermove={onMouseMove}
  onpointerup={onMouseUp}
  onpointerleave={onMouseUp}
  onpointercancel={onMouseUp}
  ondragover={onDragOver}
  ondragleave={onDragLeave}
  ondrop={onDrop}
  oncontextmenu={handleContextMenu}
  onkeydown={(e) => {
    const key = e.key;
    if (key === 'Enter' && editor.transformActive) {
      e.preventDefault();
      editor.applyTransform();
      return;
    }
    if (key === 'Escape' && editor.transformActive) {
      e.preventDefault();
      editor.cancelTransform();
      return;
    }
  }} role="application"
  aria-label="Canvas workspace"
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="document-tab" ondblclick={handleTabDblClick}>
    <span class="doc-name">{editor.projectName}{editor.projectModified ? ' *' : ''}</span>
    <span class="doc-info">@ {editor.canvas.fitToScreen ? '~' : ''}{editor.canvas.zoom.toFixed(1)}% ({editor.canvas.width}×{editor.canvas.height})</span>
    <button class="doc-close"><X size={10} /></button>
  </div>

  <div class="canvas-area" bind:this={containerEl}>
    {#if isDraggingOver}
      <div class="drop-overlay"><span>Drop image here</span></div>
    {/if}
    <div class="canvas-bg">
      <div class="canvas-transform" style="transform: scale({editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}) translate({editor.canvas.panX}px, {editor.canvas.panY}px);">
        <canvas bind:this={canvasEl} class="render-canvas" class:pixelated={isPixelated} class:size-changed={canvasSizeFlash}
          style="width: {editor.canvas.width}px; height: {editor.canvas.height}px;"></canvas>
      </div>
    </div>
    {#if editor.transformActive && editor.transformState}
      {@const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}
      {@const ts = editor.transformState}
      {@const cx = ts.x * zoom - editor.canvas.panX}
      {@const cy = ts.y * zoom - editor.canvas.panY}
      {@const cw = ts.width * zoom * ts.scaleX}
      {@const ch = ts.height * zoom * ts.scaleY}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="transform-box" style="left:calc(50% + {cx}px);top:calc(50% + {cy}px);width:{cw}px;height:{ch}px;transform:rotate({ts.rotation}deg);" onmousedown={(e) => { e.stopPropagation(); isTransforming = true; transformStart = { x: e.clientX, y: e.clientY }; transformOrig = { x: ts.x, y: ts.y, w: ts.width, h: ts.height }; transformHandle = 'move'; }}>
        <div class="transform-handle tl" data-handle="tl"></div>
        <div class="transform-handle tr" data-handle="tr"></div>
        <div class="transform-handle bl" data-handle="bl"></div>
        <div class="transform-handle br" data-handle="br"></div>
        <div class="transform-handle t" data-handle="t"></div>
        <div class="transform-handle b" data-handle="b"></div>
        <div class="transform-handle l" data-handle="l"></div>
        <div class="transform-handle r" data-handle="r"></div>
        <div class="transform-rotate-handle" data-handle="rotate"></div>
      </div>
    {/if}
    {#if showCursor}
      <div class="cursor-preview" style="left:{mouseLocal.x}px;top:{mouseLocal.y}px;width:{cursorSize}px;height:{cursorSize}px;border-color:{maskEditIndicator ? 'rgba(180,130,255,0.9)' : editor.activeTool === 'eraser' ? 'rgba(255,100,100,0.8)' : 'rgba(255,255,255,0.8)'};opacity:{editor.toolOptions[editor.activeTool]?.opacity ?? 100}%;"></div>
    {/if}
    {#if editor.selection && editor.selection.type && editor.selection.type !== 'none' && editor.selection.bounds}
      {@const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}
      {@const b = editor.selection.bounds}
      {#if editor.selection.type === 'rectangle'}
        <div class="selection-overlay" style="left:calc(50% + {b.x * zoom - editor.canvas.panX}px);top:calc(50% + {b.y * zoom - editor.canvas.panY}px);width:{b.width * zoom}px;height:{b.height * zoom}px;"></div>
      {:else if editor.selection.type === 'ellipse'}
        <svg class="selection-svg" style="left:calc(50% + {b.x * zoom - editor.canvas.panX}px);top:calc(50% + {b.y * zoom - editor.canvas.panY}px);width:{b.width * zoom}px;height:{b.height * zoom}px;">
          <ellipse cx="50%" cy="50%" rx="50%" ry="50%" class="selection-border" />
        </svg>
      {:else if editor.selection.type === 'lasso' || editor.selection.type === 'polygon'}
        {#if editor.selection.points && editor.selection.points.length > 1}
          <svg class="selection-svg" style="left:calc(50% - {editor.canvas.panX}px);top:calc(50% - {editor.canvas.panY}px);width:{editor.canvas.width * zoom}px;height:{editor.canvas.height * zoom}px;">
            <polygon points={editor.selection.points.map(p => `${p.x * zoom},${p.y * zoom}`).join(' ')} class="selection-border" />
          </svg>
        {/if}
      {:else if editor.selection.type === 'magic-wand'}
        {#if editor.selection.maskDataUrl}
          <img src={editor.selection.maskDataUrl} alt="Selection mask" class="selection-mask-overlay" style="left:calc(50% + {b.x * zoom - editor.canvas.panX}px);top:calc(50% + {b.y * zoom - editor.canvas.panY}px);width:{b.width * zoom}px;height:{b.height * zoom}px;mix-blend-mode:difference;" />
        {/if}
      {/if}
    {/if}
    {#if isLassoDrawing && lassoPoints.length > 1}
      {@const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}
      <svg class="selection-svg" style="left:calc(50% - {editor.canvas.panX}px);top:calc(50% - {editor.canvas.panY}px);width:{editor.canvas.width * zoom}px;height:{editor.canvas.height * zoom}px;">
        <polyline points={lassoPoints.map(p => `${p.x * zoom},${p.y * zoom}`).join(' ')} class="selection-border active" fill="none" />
      </svg>
    {/if}
    {#if editor.cropActive && editor.cropRect.w > 0 && editor.cropRect.h > 0}
      {@const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}
      <div class="crop-overlay" style="
        left:calc(50% + {editor.cropRect.x * zoom - editor.canvas.panX}px);
        top:calc(50% + {editor.cropRect.y * zoom - editor.canvas.panY}px);
        width:{editor.cropRect.w * zoom}px;
        height:{editor.cropRect.h * zoom}px;
      ">
        <div class="crop-actions">
          <button class="crop-btn apply" onclick={applyCrop}>Apply</button>
          <button class="crop-btn cancel" onclick={cancelCrop}>Cancel</button>
        </div>
      </div>
      <div class="crop-dim-overlay" style="
        left:calc(50% - {editor.canvas.width * zoom / 2}px - {editor.canvas.panX}px);
        top:calc(50% - {editor.canvas.height * zoom / 2}px - {editor.canvas.panY}px);
        width:{editor.canvas.width * zoom}px;
        height:{editor.canvas.height * zoom}px;
      "></div>
    {/if}
    {#if maskEditIndicator}
      <div class="mask-edit-controls">
        <span class="mask-label">Editing Mask</span>
        <button class="mask-mode-btn" class:active={editor.maskEditMode === 'reveal'}
          onclick={() => editor.maskEditMode = 'reveal'}>
          Reveal
        </button>
        <button class="mask-mode-btn" class:active={editor.maskEditMode === 'hide'}
          onclick={() => editor.maskEditMode = 'hide'}>
          Hide
        </button>
      </div>
    {/if}
  </div>

  <div class="controls-bar"><CanvasControls /></div>
</div>

{#if textInput?.active}
  {@const zoom = editor.canvas.fitToScreen ? 0.25 : editor.canvas.zoom / 100}
  {@const ff = editor.toolOptions.text.fontFamily}
  {@const fs = editor.toolOptions.text.fontSize * zoom}
  {@const fw = editor.toolOptions.text.fontWeight}
  {@const tc = editor.toolOptions.text.color}
  {@const sc = editor.toolOptions.text.strokeColor}
  {@const sw = editor.toolOptions.text.strokeWidth * zoom}
  <div class="text-overlay" class:vertical-text={editor.toolOptions.text.vertical}
    style="left:calc(50% + {textInput.x * zoom - editor.canvas.panX}px);top:calc(50% + {textInput.y * zoom - editor.canvas.panY}px);width:{Math.abs(textInput.w * zoom) || 200}px;height:{Math.abs(textInput.h * zoom) || 32}px;color:{tc};font-size:{fs}px;font-weight:{fw};-webkit-text-stroke:{sw}px {sc};{editor.toolOptions.text.vertical ? 'writing-mode:vertical-rl;' : ''}">
    <textarea class="text-input" style="font-family:{ff};{editor.toolOptions.text.italic ? 'font-style:italic;' : ''}{editor.toolOptions.text.underline ? 'text-decoration:underline;' : ''}"
      bind:value={textInput.text}
      onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); } if (e.key === 'Escape') textInput = null; }}
      onblur={() => commitText()} placeholder="Type here..." autofocus></textarea>
  </div>
{/if}

{#if ctxMenu}
  <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={canvasMenuItems} onclose={() => ctxMenu = null} onaction={handleCtxAction} />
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
  .canvas-transform { transform-origin: center center; transition: transform 0.15s ease; }
  .render-canvas { display: block; box-shadow: 0 4px 32px rgba(0, 0, 0, 0.5); image-rendering: auto; }
  .render-canvas.pixelated { image-rendering: pixelated; image-rendering: crisp-edges; }
  @keyframes size-flash { 0% { box-shadow: 0 0 0 3px var(--accent); } 100% { box-shadow: 0 4px 32px rgba(0,0,0,0.5); } }
  .render-canvas.size-changed { animation: size-flash 0.5s ease; }
  .controls-bar { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); z-index: 10; }
  .drop-overlay { position: absolute; inset: 0; background: rgba(124, 92, 235, 0.2); border: 2px dashed var(--accent); display: flex; align-items: center; justify-content: center; z-index: 5; border-radius: var(--radius-lg); margin: 8px; }
  .drop-overlay span { font-size: 16px; font-weight: 600; color: var(--accent); }
  .text-overlay { position: absolute; z-index: 20; border: 1px dashed var(--accent); background: rgba(0,0,0,0.3); pointer-events: auto; overflow: hidden; }
  .text-overlay.vertical-text { writing-mode: vertical-rl; }
  .text-input { width: 100%; height: 100%; background: transparent; border: none; outline: none; color: inherit; font: inherit; resize: none; padding: 2px; line-height: 1.2; }
  .cursor-preview { position: absolute; border: 1.5px solid; border-radius: 50%; pointer-events: none; z-index: 30; transform: translate(-50%, -50%); transition: width 0.05s, height 0.05s; }
  .selection-svg { position: absolute; pointer-events: none; z-index: 25; }
  .selection-border { fill: none; stroke: rgba(255,255,255,0.8); stroke-width: 1.5; stroke-dasharray: 6 3; animation: marching-ants 0.5s linear infinite; }
  .selection-border.active { stroke-dasharray: none; }
  .selection-overlay { position: absolute; pointer-events: none; z-index: 25; border: 1.5px dashed rgba(255,255,255,0.8); background: rgba(124, 92, 235, 0.1); animation: marching-ants 0.5s linear infinite; }
  .selection-mask-overlay { position: absolute; pointer-events: none; z-index: 25; opacity: 0.3; }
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
