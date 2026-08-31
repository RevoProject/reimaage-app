import type { ToolId, Layer, LayerStyles, CanvasState, BlendMode, HistoryEntry, ProjectData } from '../types/editor';
import { sampleLayers } from '../data/sampleLayers';
import { clamp } from '../lib/utils';

const MAX_HISTORY = 40;

function createEditorState() {
  let activeTool = $state<ToolId>('move');
  let layers = $state<Layer[]>([...sampleLayers]);
  let activeLayerId = $state<string>('background');
  let canvas = $state<CanvasState>({
    zoom: 33.3,
    panX: 0,
    panY: 0,
    fitToScreen: true,
    width: 1280,
    height: 720,
    background: '#ffffff',
  });
  let showTransformControls = $state(true);
  let autoSelect = $state(true);
  let contextBlendMode = $state<BlendMode>('Normal');
  let contextOpacity = $state(100);
  let projectName = $state('Untitled');
  let projectModified = $state(false);
  let undoStack = $state<HistoryEntry[]>([]);
  let redoStack = $state<HistoryEntry[]>([]);
  let canvasImage = $state<HTMLImageElement | null>(null);
  let layerCanvases = $state<Map<string, HTMLCanvasElement>>(new Map());
  let mainCanvas = $state<HTMLCanvasElement | null>(null);
  let fgColor = $state('#FFFFFF');
  let bgColor = $state('#000000');
  let cropActive = $state(false);
  let cropRect = $state({ x: 0, y: 0, w: 0, h: 0 });
  let selection = $state<{
    type: 'none' | 'rectangle' | 'ellipse' | 'lasso' | 'polygon' | 'magic-wand' | null;
    maskDataUrl: string | null;
    bounds: { x: number; y: number; width: number; height: number } | null;
    points: { x: number; y: number }[];
    editing: boolean;
  }>({
    type: null,
    maskDataUrl: null,
    bounds: null,
    points: [],
    editing: false,
  });
  let drawCanvasEl: HTMLCanvasElement | null = null;
  let cloneSource = $state<{ x: number; y: number } | null>(null);
  let clipboardCanvas = $state<HTMLCanvasElement | null>(null);
  let clipboardWidth = $state(0);
  let clipboardHeight = $state(0);
  let transformActive = $state(false);
  let editingMaskLayerId = $state<string | null>(null);
  let maskCanvasEl = $state<HTMLCanvasElement | null>(null);
  let maskEditMode = $state<'reveal' | 'hide'>('reveal');
  let selectionMode = $state<'replace' | 'add' | 'subtract' | 'intersect'>('replace');
  let transformState = $state<{ x: number; y: number; width: number; height: number; rotation: number; scaleX: number; scaleY: number } | null>(null);

  function pushHistory() {
    const layerCanvasData: Record<string, string> = {};
    for (const [layerId, c] of layerCanvases) {
      try { layerCanvasData[layerId] = c.toDataURL('image/png'); } catch {}
    }
    const entry: HistoryEntry = {
      layers: layers.map(l => ({ ...l })),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      activeLayerId,
      layerCanvasesData: layerCanvasData,
    };
    undoStack = [...undoStack.slice(-MAX_HISTORY + 1), entry];
    redoStack = [];
    projectModified = true;

    // Auto-save recovery data (debounced)
    if (typeof window !== 'undefined') {
      clearTimeout((window as any).__recoveryTimer);
      (window as any).__recoveryTimer = setTimeout(() => {
        import('../lib/persistence/projectRecovery').then(({ saveRecoveryData }) => {
          try {
            const layerPixelData: Record<string, string> = {};
            for (const [layerId, c] of layerCanvases) {
              try { layerPixelData[layerId] = c.toDataURL('image/png'); } catch {}
            }
            const projectData = {
              metadata: { name: projectName, version: '1.0', created: new Date().toISOString(), modified: new Date().toISOString() },
              canvas: { width: canvas.width, height: canvas.height, background: canvas.background },
              layers: layers.map(l => ({ ...l })),
              layerPixelData,
            };
            saveRecoveryData(JSON.stringify(projectData));
          } catch {}
        });
      }, 3000);
    }
  }

  function restoreLayerCanvases(data: Record<string, string>, w: number, h: number) {
    const newMap = new Map<string, HTMLCanvasElement>();
    for (const [layerId, dataUrl] of Object.entries(data)) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const img = new Image();
      img.src = dataUrl;
      try { const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0); } catch {}
      newMap.set(layerId, c);
    }
    layerCanvases = newMap;
  }

  function compositeSelectionMasks(
    existingMaskUrl: string | null,
    newMaskUrl: string,
    mode: 'replace' | 'add' | 'subtract' | 'intersect'
  ): Promise<string> {
    if (mode === 'replace' || !existingMaskUrl) {
      return Promise.resolve(newMaskUrl);
    }

    return new Promise((resolve) => {
      const existingImg = new Image();
      existingImg.onload = () => {
        const newImg = new Image();
        newImg.onload = () => {
          const w = Math.max(existingImg.width, newImg.width);
          const h = Math.max(existingImg.height, newImg.height);

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d')!;

          switch (mode) {
            case 'add':
              ctx.drawImage(existingImg, 0, 0);
              ctx.drawImage(newImg, 0, 0);
              break;
            case 'subtract':
              ctx.drawImage(existingImg, 0, 0);
              ctx.globalCompositeOperation = 'destination-out';
              ctx.drawImage(newImg, 0, 0);
              break;
            case 'intersect':
              ctx.drawImage(existingImg, 0, 0);
              ctx.globalCompositeOperation = 'destination-in';
              ctx.drawImage(newImg, 0, 0);
              break;
          }

          resolve(canvas.toDataURL());
        };
        newImg.src = newMaskUrl;
      };
      existingImg.src = existingMaskUrl;
    });
  }

  function undo() {
    if (undoStack.length === 0) return;
    const currentCanvasData: Record<string, string> = {};
    for (const [layerId, c] of layerCanvases) {
      try { currentCanvasData[layerId] = c.toDataURL('image/png'); } catch {}
    }
    const current: HistoryEntry = {
      layers: layers.map(l => ({ ...l })),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      activeLayerId,
      layerCanvasesData: currentCanvasData,
    };
    const prev = undoStack[undoStack.length - 1];
    undoStack = undoStack.slice(0, -1);
    redoStack = [...redoStack, current];

    layers = prev.layers;
    canvas = { ...canvas, width: prev.canvasWidth, height: prev.canvasHeight };
    activeLayerId = prev.activeLayerId;

    restoreLayerCanvases(prev.layerCanvasesData ?? {}, prev.canvasWidth, prev.canvasHeight);
  }

  function redo() {
    if (redoStack.length === 0) return;
    const currentCanvasData: Record<string, string> = {};
    for (const [layerId, c] of layerCanvases) {
      try { currentCanvasData[layerId] = c.toDataURL('image/png'); } catch {}
    }
    const current: HistoryEntry = {
      layers: layers.map(l => ({ ...l })),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      activeLayerId,
      layerCanvasesData: currentCanvasData,
    };
    const next = redoStack[redoStack.length - 1];
    redoStack = redoStack.slice(0, -1);
    undoStack = [...undoStack, current];

    layers = next.layers;
    canvas = { ...canvas, width: next.canvasWidth, height: next.canvasHeight };
    activeLayerId = next.activeLayerId;

    restoreLayerCanvases(next.layerCanvasesData ?? {}, next.canvasWidth, next.canvasHeight);
  }

  let toolOptions = $state<Record<string, any>>({
    text: { fontFamily: 'Inter', fontSize: 32, fontWeight: '400', color: '#ffffff', strokeColor: '#000000', strokeWidth: 0, italic: false, underline: false, vertical: false },
    shape: { fill: '#ffffff', stroke: '#000000', strokeWidth: 0, shapeType: 'rectangle' },
    brush: { size: 32, opacity: 100, flow: 80, hardness: 60 },
    eraser: { size: 32, opacity: 100, hardness: 60 },
    crop: { lockAspect: false, aspectW: 0, aspectH: 0 },
    marquee: { style: 'rectangle' },
  });

  let loadedFonts = $state<string[]>([]);

  function ensureLayerCanvasLocal(layerId: string, w: number, h: number): HTMLCanvasElement {
    let c = layerCanvases.get(layerId);
    if (!c) {
      c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const newMap = new Map(layerCanvases);
      newMap.set(layerId, c);
      layerCanvases = newMap;
    }
    return c;
  }

  return {
    get activeTool() { return activeTool; },
    set activeTool(v: ToolId) { activeTool = v; },
    get layers() { return layers; },
    set layers(v: Layer[]) { layers = v; },
    get activeLayerId() { return activeLayerId; },
    set activeLayerId(v: string) { activeLayerId = v; },
    get canvas() { return canvas; },
    set canvas(v: CanvasState) { canvas = v; },
    get showTransformControls() { return showTransformControls; },
    set showTransformControls(v: boolean) { showTransformControls = v; },
    get autoSelect() { return autoSelect; },
    set autoSelect(v: boolean) { autoSelect = v; },
    get contextBlendMode() { return contextBlendMode; },
    set contextBlendMode(v: BlendMode) { contextBlendMode = v; },
    get contextOpacity() { return contextOpacity; },
    set contextOpacity(v: number) { contextOpacity = v; },
    get projectName() { return projectName; },
    set projectName(v: string) { projectName = v; },
    get projectModified() { return projectModified; },
    set projectModified(v: boolean) { projectModified = v; },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    get canvasImage() { return canvasImage; },
    set canvasImage(v: HTMLImageElement | null) { canvasImage = v; },
    get mainCanvas() { return mainCanvas; },
    set mainCanvas(v: HTMLCanvasElement | null) { mainCanvas = v; },
    get fgColor() { return fgColor; },
    set fgColor(v: string) { fgColor = v; },
    get bgColor() { return bgColor; },
    set bgColor(v: string) { bgColor = v; },
    get cropActive() { return cropActive; },
    set cropActive(v: boolean) { cropActive = v; },
    get cropRect() { return cropRect; },
    set cropRect(v: { x: number; y: number; w: number; h: number }) { cropRect = v; },
    get selection() { return selection; },
    set selection(v: typeof selection) { selection = v; },
    get selectionMode() { return selectionMode; },
    set selectionMode(v: 'replace' | 'add' | 'subtract' | 'intersect') { selectionMode = v; },
    get selectionRect() { return selection.bounds ? { x: selection.bounds.x, y: selection.bounds.y, w: selection.bounds.width, h: selection.bounds.height } : null; },
    set selectionRect(v: { x: number; y: number; w: number; h: number } | null) {
      if (v === null) {
        selection = { ...selection, type: null, maskDataUrl: null, bounds: null, points: [], editing: false };
      } else {
        const bounds = { x: v.x, y: v.y, width: v.w, height: v.h };
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = Math.max(1, Math.round(v.w));
        maskCanvas.height = Math.max(1, Math.round(v.h));
        const mCtx = maskCanvas.getContext('2d')!;
        mCtx.fillStyle = 'white';
        mCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
        const maskUrl = maskCanvas.toDataURL();
        if (selectionMode === 'replace' || !selection.maskDataUrl) {
          selection = { ...selection, type: 'rectangle', maskDataUrl: maskUrl, bounds, points: [], editing: false };
        } else {
          compositeSelectionMasks(selection.maskDataUrl, maskUrl, selectionMode).then((composited) => {
            selection = { ...selection, maskDataUrl: composited, bounds, editing: false };
          });
        }
      }
    },
    get transformActive() { return transformActive; },
    set transformActive(v: boolean) { transformActive = v; },
    get transformState() { return transformState; },
    set transformState(v: any) { transformState = v; },
    get drawCanvasEl() { return drawCanvasEl; },
    set drawCanvasEl(v: HTMLCanvasElement | null) { drawCanvasEl = v; },
    get editingMaskLayerId() { return editingMaskLayerId; },
    set editingMaskLayerId(v: string | null) { editingMaskLayerId = v; },
    get maskCanvasEl() { return maskCanvasEl; },
    set maskCanvasEl(v: HTMLCanvasElement | null) { maskCanvasEl = v; },
    get maskEditMode() { return maskEditMode; },
    set maskEditMode(v: 'reveal' | 'hide') { maskEditMode = v; },
    get layerCanvases() { return layerCanvases; },
    get cloneSource() { return cloneSource; },
    set cloneSource(v: { x: number; y: number } | null) { cloneSource = v; },
    get clipboardCanvas() { return clipboardCanvas; },
    get clipboardWidth() { return clipboardWidth; },
    get clipboardHeight() { return clipboardHeight; },
    get toolOptions() { return toolOptions; },
    set toolOptions(v: Record<string, any>) { toolOptions = v; },
    get loadedFonts() { return loadedFonts; },
    set loadedFonts(v: string[]) { loadedFonts = v; },

    updateToolOption(tool: string, key: string, value: any) {
      toolOptions = { ...toolOptions, [tool]: { ...toolOptions[tool], [key]: value } };
    },
    addLoadedFont(fontName: string) {
      if (!loadedFonts.includes(fontName)) loadedFonts = [...loadedFonts, fontName];
    },

    pushHistory,
    undo,
    redo,

    ensureLayerCanvas(layerId: string, width: number, height: number): HTMLCanvasElement {
      let c = layerCanvases.get(layerId);
      if (!c) {
        c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        const newMap = new Map(layerCanvases);
        newMap.set(layerId, c);
        layerCanvases = newMap;
      }
      return c;
    },
    getLayerCanvas(layerId: string): HTMLCanvasElement | undefined {
      return layerCanvases.get(layerId);
    },
    setLayerCanvas(layerId: string, canvas: HTMLCanvasElement) {
      const newMap = new Map(layerCanvases);
      newMap.set(layerId, canvas);
      layerCanvases = newMap;
    },

    setActiveTool(tool: ToolId) {
      activeTool = tool;
    },
    selectLayer(id: string) {
      activeLayerId = id;
    },
    toggleLayerVisibility(id: string) {
      pushHistory();
      const idx = layers.findIndex(l => l.id === id);
      if (idx >= 0) {
        layers = layers.map((l, i) => i === idx ? { ...l, visible: !l.visible } : l);
      }
    },
    updateBrushSize(size: number) {
      toolOptions = { ...toolOptions, brush: { ...toolOptions.brush, size: clamp(size, 1, 500) } };
    },
    updateBrushOpacity(opacity: number) {
      toolOptions = { ...toolOptions, brush: { ...toolOptions.brush, opacity: clamp(opacity, 0, 100) } };
    },
    updateBrushFlow(flow: number) {
      toolOptions = { ...toolOptions, brush: { ...toolOptions.brush, flow: clamp(flow, 0, 100) } };
    },
    updateBrushHardness(hardness: number) {
      toolOptions = { ...toolOptions, brush: { ...toolOptions.brush, hardness: clamp(hardness, 0, 100) } };
    },
    setZoom(zoom: number) {
      canvas = { ...canvas, zoom: clamp(zoom, 1, 3200), fitToScreen: false };
    },
    fitToScreen() {
      canvas = { ...canvas, zoom: 33.3, fitToScreen: true, panX: 0, panY: 0 };
    },
    zoomIn() {
      const steps = [1, 2, 3, 5, 8, 12, 16, 25, 33, 50, 67, 100, 150, 200, 300, 400, 500, 600, 800, 1200, 1600, 2400, 3200];
      const next = steps.find(s => s > canvas.zoom) ?? 3200;
      canvas = { ...canvas, zoom: next, fitToScreen: false };
    },
    zoomOut() {
      const steps = [1, 2, 3, 5, 8, 12, 16, 25, 33, 50, 67, 100, 150, 200, 300, 400, 500, 600, 800, 1200, 1600, 2400, 3200];
      const prev = [...steps].reverse().find(s => s < canvas.zoom) ?? 1;
      canvas = { ...canvas, zoom: prev, fitToScreen: false };
    },
    setZoomPreset(preset: number) {
      canvas = { ...canvas, zoom: preset, fitToScreen: false };
    },
    setCanvasSize(width: number, height: number) {
      pushHistory();
      canvas = { ...canvas, width, height };
    },
    addLayer() {
      pushHistory();
      const id = `layer-${Date.now()}`;
      const newLayer: Layer = {
        id,
        name: `Layer ${layers.length + 1}`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'Normal',
        type: 'image',
        cornerRadius: 0,
        x: 0,
        y: 0,
      };
      ensureLayerCanvasLocal(id, canvas.width, canvas.height);
      layers = [...layers, newLayer];
      activeLayerId = id;
    },
    duplicateLayer(id: string) {
      const src = layers.find(l => l.id === id);
      if (!src) return;
      pushHistory();
      const newId = `${id}-copy-${Date.now()}`;
      const dup: Layer = { ...src, id: newId, name: `${src.name} copy`, locked: false, cornerRadius: src.cornerRadius ?? 0 };
      const srcCanvas = layerCanvases.get(id);
      if (srcCanvas) {
        const newCanvas = document.createElement('canvas');
        newCanvas.width = srcCanvas.width;
        newCanvas.height = srcCanvas.height;
        newCanvas.getContext('2d')!.drawImage(srcCanvas, 0, 0);
        const newMap = new Map(layerCanvases);
        newMap.set(newId, newCanvas);
        layerCanvases = newMap;
      }
      const idx = layers.findIndex(l => l.id === id);
      layers = [...layers.slice(0, idx + 1), dup, ...layers.slice(idx + 1)];
      activeLayerId = newId;
    },
    deleteLayer(id: string) {
      if (layers.length <= 1) return;
      pushHistory();
      layers = layers.filter(l => l.id !== id);
      if (activeLayerId === id) {
        activeLayerId = layers[layers.length - 1].id;
      }
      const newMap = new Map(layerCanvases);
      newMap.delete(id);
      layerCanvases = newMap;
    },
    renameLayer(id: string, name: string) {
      layers = layers.map(l => l.id === id ? { ...l, name } : l);
    },
    moveLayerUp(id: string) {
      const idx = layers.findIndex(l => l.id === id);
      if (idx < 0 || idx >= layers.length - 1) return;
      pushHistory();
      const arr = [...layers];
      [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
      layers = arr;
    },
    moveLayerDown(id: string) {
      const idx = layers.findIndex(l => l.id === id);
      if (idx <= 0) return;
      pushHistory();
      const arr = [...layers];
      [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
      layers = arr;
    },
    moveLayerToTop(id: string) {
      const idx = layers.findIndex(l => l.id === id);
      if (idx < 0 || idx === layers.length - 1) return;
      pushHistory();
      const layer = layers[idx];
      layers = [...layers.filter(l => l.id !== id), layer];
    },
    moveLayerToBottom(id: string) {
      const idx = layers.findIndex(l => l.id === id);
      if (idx <= 0) return;
      pushHistory();
      const layer = layers[idx];
      layers = [layer, ...layers.filter(l => l.id !== id)];
    },
    reorderLayer(dragId: string, dropTargetId: string, position: 'before' | 'after') {
      if (dragId === dropTargetId) return;
      const dragIdx = layers.findIndex(l => l.id === dragId);
      const dropIdx = layers.findIndex(l => l.id === dropTargetId);
      if (dragIdx < 0 || dropIdx < 0) return;

      pushHistory();

      const dragged = layers[dragIdx];
      const withoutDragged = layers.filter(l => l.id !== dragId);

      let newDropIdx = withoutDragged.findIndex(l => l.id === dropTargetId);
      if (position === 'after') newDropIdx += 1;

      const result = [...withoutDragged];
      result.splice(newDropIdx, 0, dragged);
      layers = result;
    },
    setLayerOpacity(id: string, opacity: number) {
      layers = layers.map(l => l.id === id ? { ...l, opacity: clamp(opacity, 0, 100) } : l);
    },
    setProject(name: string, w: number, h: number, bg: string, img?: HTMLImageElement) {
      projectName = name;
      projectModified = false;
      canvas = { ...canvas, width: w, height: h, background: bg, zoom: 33.3, fitToScreen: true, panX: 0, panY: 0 };
      canvasImage = img ?? null;
      layers = [{
        id: 'background',
        name: 'Background',
        visible: true,
        locked: true,
        opacity: 100,
        blendMode: 'Normal',
        type: 'image',
        cornerRadius: 0,
        x: 0,
        y: 0,
      }];
      activeLayerId = 'background';
      undoStack = [];
      redoStack = [];
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = w;
      bgCanvas.height = h;
      if (img) {
        bgCanvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
      }
      const newMap = new Map<string, HTMLCanvasElement>();
      newMap.set('background', bgCanvas);
      layerCanvases = newMap;
    },
    loadProject(data: ProjectData, _img?: HTMLImageElement) {
      projectName = data.metadata.name;
      projectModified = false;
      canvas = { ...canvas, width: data.canvas.width, height: data.canvas.height, background: data.canvas.background ?? '#ffffff', zoom: 33.3, fitToScreen: true, panX: 0, panY: 0 };
      layers = data.layers;
      activeLayerId = data.layers[0]?.id ?? '';
      undoStack = [];
      redoStack = [];
      const newMap = new Map<string, HTMLCanvasElement>();
      if (data.layerPixelData) {
        for (const [layerId, dataUrl] of Object.entries(data.layerPixelData)) {
          const c = document.createElement('canvas');
          c.width = data.canvas.width;
          c.height = data.canvas.height;
          const img = new Image();
          img.src = dataUrl;
          try { c.getContext('2d')!.drawImage(img, 0, 0); } catch {}
          newMap.set(layerId, c);
        }
      }
      for (const layer of data.layers) {
        if (!newMap.has(layer.id)) {
          const c = document.createElement('canvas');
          c.width = data.canvas.width;
          c.height = data.canvas.height;
          newMap.set(layer.id, c);
        }
      }
      layerCanvases = newMap;
      canvasImage = _img ?? null;
    },
    getProjectData(): ProjectData {
      const layerPixelData: Record<string, string> = {};
      for (const [layerId, c] of layerCanvases) {
        try { layerPixelData[layerId] = c.toDataURL('image/png'); } catch {}
      }
      return {
        metadata: {
          name: projectName,
          version: '1.0',
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
        },
        canvas: {
          width: canvas.width,
          height: canvas.height,
          background: canvas.background,
        },
        layers: layers.map(l => ({ ...l })),
        layerPixelData,
      };
    },
    rotateCanvas(degrees: number) {
      pushHistory();
      if (canvasImage) {
        import('../services/imageUtils').then(({ rotateImage, createCanvasFromImage }) => {
          const tempCanvas = createCanvasFromImage(canvasImage!);
          const rotated = rotateImage(tempCanvas, degrees);
          const newImg = new Image();
          newImg.onload = () => { canvasImage = newImg; };
          newImg.src = rotated.toDataURL();
          if (degrees === 90 || degrees === -90 || degrees === 270 || degrees === -270) {
            canvas = { ...canvas, width: canvas.height, height: canvas.width };
          }
        });
      } else {
        if (degrees === 90 || degrees === -90) {
          const tmp = canvas.width;
          canvas = { ...canvas, width: canvas.height, height: tmp };
        }
      }
    },
    flipCanvas(horizontal: boolean) {
      pushHistory();
      if (canvasImage) {
        import('../services/imageUtils').then(({ flipImage, createCanvasFromImage }) => {
          const tempCanvas = createCanvasFromImage(canvasImage!);
          const flipped = flipImage(tempCanvas, horizontal, !horizontal);
          const newImg = new Image();
          newImg.onload = () => { canvasImage = newImg; };
          newImg.src = flipped.toDataURL();
        });
      }
    },
    resizeCanvas(w: number, h: number) {
      pushHistory();
      if (canvasImage) {
        import('../services/imageUtils').then(({ resizeImage, createCanvasFromImage }) => {
          const tempCanvas = createCanvasFromImage(canvasImage!);
          const resized = resizeImage(tempCanvas, w, h);
          const newImg = new Image();
          newImg.onload = () => { canvasImage = newImg; };
          newImg.src = resized.toDataURL();
        });
      }
      canvas = { ...canvas, width: w, height: h };
    },
    applyCrop() {
      if (!cropActive) return;
      pushHistory();
      cropActive = false;
    },
    updateLayerStyles(id: string, styles: LayerStyles) {
      pushHistory();
      layers = layers.map(l => l.id === id ? { ...l, styles } : l);
    },
    setCornerRadius(id: string, radius: number) {
      pushHistory();
      layers = layers.map(l => l.id === id ? { ...l, cornerRadius: radius } : l);
    },
    startTransform() {
      const layer = layers.find(l => l.id === activeLayerId);
      if (!layer) return;
      transformActive = true;
      transformState = {
        x: layer.x ?? 0,
        y: layer.y ?? 0,
        width: canvas.width,
        height: canvas.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      };
    },
    applyTransform() {
      if (!transformActive || !transformState) return;
      pushHistory();
      const idx = layers.findIndex(l => l.id === activeLayerId);
      if (idx >= 0) {
        layers = layers.map((l, i) => i === idx ? { ...l, x: transformState!.x, y: transformState!.y } : l);
      }
      transformActive = false;
      transformState = null;
    },
    cancelTransform() {
      transformActive = false;
      transformState = null;
    },
    adjustLayer(id: string, key: string, value: number | boolean | { inputBlack: number; inputMid: number; inputWhite: number } | { points: { x: number; y: number }[] }) {
      pushHistory();
      layers = layers.map(l => {
        if (l.id !== id) return l;
        const adj = l.adjustments ?? { brightness: 0, contrast: 0, saturation: 0, exposure: 0, grayscale: false, invert: false, hue: 0, lightness: 0 };
        return { ...l, adjustments: { ...adj, [key]: value } };
      });
    },

    startMaskEditing(layerId: string) {
      const layer = layers.find(l => l.id === layerId);
      if (!layer) return;
      editingMaskLayerId = layerId;
      if (!layer.mask) {
        // Inline reveal-all mask creation
        const layerIdx = layers.findIndex(l => l.id === layerId);
        if (layerIdx >= 0) {
          const c = document.createElement('canvas');
          c.width = canvas.width;
          c.height = canvas.height;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, c.width, c.height);
          layers = layers.map((l, i) => i === layerIdx ? {
            ...l,
            mask: { enabled: true, imageData: c.toDataURL() },
          } : l);
        }
      }
      const updatedLayer = layers.find(l => l.id === layerId);
      if (updatedLayer?.mask?.imageData) {
        const c = document.createElement('canvas');
        c.width = canvas.width;
        c.height = canvas.height;
        const img = new Image();
        img.onload = () => {
          c.getContext('2d')!.drawImage(img, 0, 0);
          maskCanvasEl = c;
        };
        img.src = updatedLayer.mask.imageData;
      }
    },
    stopMaskEditing() {
      if (!editingMaskLayerId || !maskCanvasEl) {
        editingMaskLayerId = null;
        maskCanvasEl = null;
        return;
      }
      const dataUrl = maskCanvasEl.toDataURL('image/png');
      const layerIdx = layers.findIndex(l => l.id === editingMaskLayerId);
      if (layerIdx >= 0) {
        pushHistory();
        layers = layers.map((l, i) => i === layerIdx ? {
          ...l,
          mask: { ...l.mask!, imageData: dataUrl },
        } : l);
      }
      editingMaskLayerId = null;
      maskCanvasEl = null;
    },

    selectInverse() {
      if (!selection.maskDataUrl || !selection.bounds) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < data.data.length; i += 4) {
          data.data[i] = 255 - data.data[i];
        }
        ctx.putImageData(data, 0, 0);
        selection = { ...selection, maskDataUrl: c.toDataURL() };
      };
      img.src = selection.maskDataUrl;
    },
    selectFeather(radius: number) {
      if (!selection.maskDataUrl || !selection.bounds) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.filter = `blur(${radius}px)`;
        ctx.drawImage(img, 0, 0);
        ctx.filter = 'none';
        selection = { ...selection, maskDataUrl: c.toDataURL() };
      };
      img.src = selection.maskDataUrl;
    },
    selectExpand(px: number) {
      if (!selection.maskDataUrl || !selection.bounds) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = 'white';
        for (let angle = 0; angle < 360; angle += 10) {
          const rad = (angle * Math.PI) / 180;
          const dx = Math.cos(rad) * px;
          const dy = Math.sin(rad) * px;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(img, dx, dy);
        }
        selection = { ...selection, maskDataUrl: c.toDataURL() };
      };
      img.src = selection.maskDataUrl;
    },
    selectContract(px: number) {
      if (!selection.maskDataUrl || !selection.bounds) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'white';
        for (let angle = 0; angle < 360; angle += 10) {
          const rad = (angle * Math.PI) / 180;
          const dx = Math.cos(rad) * px;
          const dy = Math.sin(rad) * px;
          ctx.drawImage(img, dx, dy);
        }
        selection = { ...selection, maskDataUrl: c.toDataURL() };
      };
      img.src = selection.maskDataUrl;
    },
    addLayerMaskFromSelection() {
      const layerIdx = layers.findIndex(l => l.id === activeLayerId);
      if (layerIdx < 0 || !selection.maskDataUrl) return;
      pushHistory();
      layers = layers.map((l, i) => i === layerIdx ? {
        ...l,
        mask: { enabled: true, imageData: selection.maskDataUrl! },
      } : l);
    },
    addLayerMaskRevealAll() {
      const layerIdx = layers.findIndex(l => l.id === activeLayerId);
      if (layerIdx < 0) return;
      pushHistory();
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, c.width, c.height);
      layers = layers.map((l, i) => i === layerIdx ? {
        ...l,
        mask: { enabled: true, imageData: c.toDataURL() },
      } : l);
    },
    addLayerMaskHideAll() {
      const layerIdx = layers.findIndex(l => l.id === activeLayerId);
      if (layerIdx < 0) return;
      pushHistory();
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, c.width, c.height);
      layers = layers.map((l, i) => i === layerIdx ? {
        ...l,
        mask: { enabled: true, imageData: c.toDataURL() },
      } : l);
    },
    deleteLayerMask() {
      const layerIdx = layers.findIndex(l => l.id === activeLayerId);
      if (layerIdx < 0) return;
      pushHistory();
      layers = layers.map((l, i) => i === layerIdx ? { ...l, mask: undefined } : l);
    },
    toggleLayerMask() {
      const layerIdx = layers.findIndex(l => l.id === activeLayerId);
      if (layerIdx < 0) return;
      const layer = layers[layerIdx];
      if (!layer.mask) return;
      pushHistory();
      layers = layers.map((l, i) => i === layerIdx ? { ...l, mask: { ...l.mask!, enabled: !l.mask!.enabled } } : l);
    },

    copySelection() {
      const activeCanvas = layerCanvases.get(activeLayerId);
      if (!activeCanvas) return;

      const sel = selection;
      if (sel.type && sel.type !== 'none' && sel.bounds) {
        const { x, y, width, height } = sel.bounds;
        const c = document.createElement('canvas');
        c.width = Math.round(width);
        c.height = Math.round(height);
        const ctx = c.getContext('2d')!;
        ctx.drawImage(activeCanvas, Math.round(x), Math.round(y), Math.round(width), Math.round(height), 0, 0, Math.round(width), Math.round(height));
        clipboardCanvas = c;
        clipboardWidth = Math.round(width);
        clipboardHeight = Math.round(height);
      } else {
        const c = document.createElement('canvas');
        c.width = activeCanvas.width;
        c.height = activeCanvas.height;
        c.getContext('2d')!.drawImage(activeCanvas, 0, 0);
        clipboardCanvas = c;
        clipboardWidth = activeCanvas.width;
        clipboardHeight = activeCanvas.height;
      }
    },

    cutSelection() {
      const activeCanvas = layerCanvases.get(activeLayerId);
      if (!activeCanvas) return;

      pushHistory();

      const sel = selection;
      if (sel.type && sel.type !== 'none' && sel.bounds) {
        const ctx = activeCanvas.getContext('2d')!;
        const { x, y, width, height } = sel.bounds;

        const c = document.createElement('canvas');
        c.width = Math.round(width);
        c.height = Math.round(height);
        const cCtx = c.getContext('2d')!;
        cCtx.drawImage(activeCanvas, Math.round(x), Math.round(y), Math.round(width), Math.round(height), 0, 0, Math.round(width), Math.round(height));
        clipboardCanvas = c;
        clipboardWidth = Math.round(width);
        clipboardHeight = Math.round(height);

        ctx.clearRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
      } else {
        const c = document.createElement('canvas');
        c.width = activeCanvas.width;
        c.height = activeCanvas.height;
        c.getContext('2d')!.drawImage(activeCanvas, 0, 0);
        clipboardCanvas = c;
        clipboardWidth = activeCanvas.width;
        clipboardHeight = activeCanvas.height;

        activeCanvas.getContext('2d')!.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
      }
    },

    pasteClipboard() {
      if (!clipboardCanvas) return;
      pushHistory();

      const newId = `pasted-${Date.now()}`;
      const newLayer: Layer = {
        id: newId,
        name: 'Pasted Layer',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'Normal',
        type: 'image',
        cornerRadius: 0,
        x: 0,
        y: 0,
      };

      const newCanvas = document.createElement('canvas');
      newCanvas.width = canvas.width;
      newCanvas.height = canvas.height;
      const ctx = newCanvas.getContext('2d')!;
      ctx.drawImage(clipboardCanvas, 0, 0);

      const newMap = new Map(layerCanvases);
      newMap.set(newId, newCanvas);
      layerCanvases = newMap;

      const activeIdx = layers.findIndex(l => l.id === activeLayerId);
      layers = [...layers.slice(0, activeIdx + 1), newLayer, ...layers.slice(activeIdx + 1)];
      activeLayerId = newId;
      activeTool = 'move' as ToolId;
    },

    get historyLabels() { return undoStack.map((_, i) => `Step ${i + 1}`); },
    get historyIndex() { return undoStack.length; },
    get historyTotal() { return undoStack.length + redoStack.length; },

    async applyNewSelection(
      newType: string,
      newBounds: { x: number; y: number; width: number; height: number } | null,
      newMaskUrl: string | null,
      newPoints: { x: number; y: number }[] = []
    ) {
      if (selectionMode === 'replace' || !selection.maskDataUrl) {
        selection = {
          type: newType as any,
          maskDataUrl: newMaskUrl,
          bounds: newBounds,
          points: newPoints,
          editing: false,
        };
      } else if (newMaskUrl) {
        const composited = await compositeSelectionMasks(selection.maskDataUrl, newMaskUrl, selectionMode);
        selection = {
          ...selection,
          maskDataUrl: composited,
          bounds: newBounds ?? selection.bounds,
        };
      }
    },

    jumpToHistory(index: number) {
      if (index < 0 || index >= undoStack.length) return;

      const currentCanvasData: Record<string, string> = {};
      for (const [layerId, c] of layerCanvases) {
        try { currentCanvasData[layerId] = c.toDataURL('image/png'); } catch {}
      }
      const current: HistoryEntry = {
        layers: layers.map(l => ({ ...l })),
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        activeLayerId,
        layerCanvasesData: currentCanvasData,
      };
      redoStack = [...redoStack, current];

      const target = undoStack[index];
      undoStack = undoStack.slice(0, index);

      layers = target.layers;
      canvas = { ...canvas, width: target.canvasWidth, height: target.canvasHeight };
      activeLayerId = target.activeLayerId;
      restoreLayerCanvases(target.layerCanvasesData ?? {}, target.canvasWidth, target.canvasHeight);
    },
  };
}

export const editor = createEditorState();
