/** Every command of the application. Menus, search, shortcuts and buttons all end up here. */
import { editor } from '../stores/editor.svelte';
import { modals } from '../stores/modals.svelte';
import { ui } from '../stores/ui.svelte';
import { effects } from '../data/effects';
import { clearRecoveryData } from '../lib/persistence/projectRecovery';
import type { ToolId } from '../types/editor';
import { adjustmentItems } from '../data/sampleAssets';
import { createAdjustmentLayer } from './effectSession';
import { exportCanvas, exportDocument } from './exportService';
import { FormatError, IMAGE_TYPES, pickFile, readImage, readPages, type OpenedImage } from './fileService';
import { downloadBlob, safeFilename } from './imageUtils';
import { deserializeProject, projectToBlob } from './projectSerializer';

export async function confirmDiscard(): Promise<boolean> {
  return !editor.projectModified ||
    modals.showConfirm(`"${editor.projectName}" has unsaved changes. Continue and discard them?`);
}

function hasTransparency(canvas: HTMLCanvasElement): boolean {
  const d = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
  return false;
}

/** Each page becomes a layer; only the first one is visible. */
function openPages(name: string, pages: OpenedImage[]) {
  const [first] = pages;
  const items = pages.map((p, i) => ({ layer: editor.makeLayer(`page-${i}-${Date.now()}`, p.name, { visible: i === 0 }), canvas: p.canvas })).reverse();
  editor.loadLayers(name.replace(/\.[^.]+$/, ''), first.width, first.height, '#ffffff', items);
  ui.notify(`Opened ${pages.length} pages as layers. The first one is visible.`, 'info');
}

/** What to tell when a file cannot be read. */
function explain(verb: string, file: File, err: unknown) {
  console.error(err);
  ui.notify(`Could not ${verb} "${file.name}". ${err instanceof FormatError ? err.message : 'The file is damaged or not supported'}.`, 'error');
}

function openAsProject(img: OpenedImage) {
  editor.setProject(img.name.replace(/\.[^.]+$/, ''), img.width, img.height, hasTransparency(img.canvas) ? 'transparent' : '#ffffff', img.canvas);
}

/** Opens any supported file as the current project. */
export async function openFile(file: File): Promise<void> {
  const name = file.name.toLowerCase();
  try {
    if (/\.(reevimg|reimage|json)$/.test(name)) {
      const data = deserializeProject(await file.text());
      if (await confirmDiscard()) { await editor.loadProject(data); editor.projectFormat = 'reevimg'; }
    } else if (/\.ps[db]$/.test(name)) {
      const { readPsdLayers } = await import('./psd');
      const psd = await readPsdLayers(file);
      if (!(await confirmDiscard())) return;
      editor.loadLayers(file.name.replace(/\.[^.]+$/, ''), psd.width, psd.height, psd.background, psd.items);
      if (psd.lost.length > 0) await modals.showAlert(`Some parts of "${file.name}" could not be taken over: ${psd.lost.join(', ')}. Keep the original file if you need them.`);
    } else {
      const pages = await readPages(file);
      if (!(await confirmDiscard())) return;
      if (pages.length === 1) openAsProject(pages[0]); else openPages(file.name, pages);
    }
  } catch (err) {
    explain('open', file, err);
  }
}

export async function importFileAsLayer(file: File): Promise<void> {
  try {
    const img = await readImage(file);
    editor.addImageLayer(img.canvas, img.name);
  } catch (err) {
    explain('import', file, err);
  }
}

/** A picture from the system clipboard. Our own copy goes back to the place it came from. */
export async function pasteImage(file: Blob): Promise<void> {
  try {
    const img = await readImage(new File([file], 'Pasted Layer.png', { type: file.type }));
    if (editor.isOwnCopy(img.width, img.height)) editor.pasteClipboard();
    else editor.addImageLayer(img.canvas, 'Pasted Layer');
  } catch (err) {
    console.error(err);
    ui.notify('The copied picture could not be pasted.', 'error');
  }
}

async function paste() {
  if (!editor.clipboardFresh) {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(t => t.startsWith('image/'));
        if (type) { await pasteImage(await item.getType(type)); return; }
      }
    } catch { /* not allowed or not supported: our own clipboard is still there */ }
  }
  editor.pasteClipboard();
}

/** Copied pixels are also offered to other programs. */
function copy() {
  const canvas = editor.copySelection() && editor.copiedCanvas;
  if (!canvas || typeof ClipboardItem === 'undefined') return;
  const png = new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No picture'))), 'image/png'));
  try { navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).catch(() => {}); } catch { /* only inside the app then */ }
}

async function pick(accept: string, use: (file: File) => Promise<void>) {
  const file = await pickFile(accept);
  if (file) await use(file);
}

async function saveProject(askName = false) {
  if (askName) {
    const name = await modals.showInput({ title: 'Save Project As (.psd or .reevimg)', value: `${editor.projectName}.${editor.projectFormat}`, placeholder: 'Project name' });
    if (name === null) return;
    const ending = name.match(/\.(psd|reevimg)$/i);
    if (ending) editor.projectFormat = ending[1].toLowerCase() as 'psd' | 'reevimg';
    editor.projectName = name.replace(/\.(psd|reevimg)$/i, '').trim() || 'Untitled';
  }
  try {
    const psd = editor.projectFormat === 'psd';
    const blob = psd ? await (await import('./psd')).exportPsd() : projectToBlob(editor.getProjectData());
    downloadBlob(blob, `${safeFilename(editor.projectName)}.${editor.projectFormat}`);
    editor.markSaved();
    await clearRecoveryData();
    ui.notify('Project saved.', 'success');
    if (psd && (editor.paths.length > 0 || editor.layers.some(l => l.cornerRadius > 0))) {
      ui.notify('PSD files keep no saved paths, and round corners become pixels. Save As with .reevimg keeps both.', 'info');
    }
  } catch (err) {
    console.error(err);
    ui.notify('The project could not be saved.', 'error');
  }
}

async function savePsd() {
  try {
    const { exportPsd } = await import('./psd');
    downloadBlob(await exportPsd(), `${safeFilename(editor.projectName)}.psd`);
    ui.notify('PSD exported.', 'success');
  } catch (err) {
    console.error(err);
    ui.notify('PSD export failed.', 'error');
  }
}

async function quickExport() {
  const { width, height } = editor.canvas;
  try {
    await exportCanvas(exportDocument(), { filename: editor.projectName, format: 'png', width, height, quality: 100, maintainAspect: true });
    ui.notify('PNG exported.', 'success');
  } catch (err) {
    console.error(err);
    ui.notify('Export failed.', 'error');
  }
}

/** Uses the system share sheet where there is one, otherwise opens the export dialog. */
async function share() {
  const blob = await new Promise<Blob | null>(resolve => exportDocument().toBlob(resolve, 'image/png'));
  const file = blob && new File([blob], `${safeFilename(editor.projectName)}.png`, { type: 'image/png' });
  if (!file || !navigator.canShare?.({ files: [file] })) { modals.exportOpen = true; return; }
  try {
    await navigator.share({ files: [file], title: editor.projectName });
  } catch (err) {
    if ((err as Error).name !== 'AbortError') modals.exportOpen = true;
  }
}

async function selectionAmount(title: string, value: string, use: (px: number) => void) {
  if (!editor.selection.mask) { ui.notify('Select an area first.', 'info'); return; }
  const input = await modals.showInput({ title: `${title} (pixels)`, value, type: 'number', min: '1', max: '250' });
  if (input !== null) use(parseFloat(input));
}

/** Opens whatever the layer is edited with. */
function editLayer() {
  const layer = editor.activeLayer;
  if (layer?.type === 'adjustment' && layer.adjustmentKind) return runAction(layer.adjustmentKind);
  if (layer?.type === 'adjustment') { ui.notify('This adjustment comes from Photoshop and has no settings here.', 'info'); return; }
  if (layer?.text) { editor.setActiveTool('text'); editor.textRequest = layer.id; return; }
  modals.blendingOptionsLayerId = editor.activeLayerId;
  modals.blendingOptionsOpen = true;
}

/** Photoshop's Adjustments panel: a new layer above the active one, with its dialog open. */
async function newAdjustmentLayer(kind: string) {
  const name = kind === 'invert' ? 'Invert' : adjustmentItems.find(a => a.id === kind)?.label;
  if (!name) return;
  if (kind !== 'invert') { createAdjustmentLayer(kind, name); await runAction(kind); return; }
  const before = editor.captureState('Invert Layer');
  editor.addAdjustmentLayer(kind, name);
  editor.setAdjustments(editor.activeLayerId, { invert: true });
  editor.commitHistory(before);
}

const actions: Record<string, () => unknown> = {
  'new-project': () => { modals.newProjectOpen = true; },
  'open-image': () => pick(`${IMAGE_TYPES},.psd,.psb`, openFile),
  'open-project': () => pick('.psd,.psb,.reevimg,.reimage,.json', openFile),
  'import-layer': () => pick(IMAGE_TYPES, importFileAsLayer),
  'import-svg': () => pick('.svg,image/svg+xml', importFileAsLayer),
  'import-psd': () => pick('.psd,.psb', openFile),
  'save': () => saveProject(),
  'save-as': () => saveProject(true),
  'export': () => { modals.exportOpen = true; },
  'quick-export-png': quickExport,
  'export-psd': savePsd,
  'share': share,
  'close': async () => { if (await confirmDiscard()) editor.setProject('Untitled', 1280, 720, '#ffffff'); },
  'undo': editor.undo,
  'redo': editor.redo,
  'cut': () => editor.cutSelection(),
  'copy': copy,
  'paste': paste,
  'delete': () => editor.clearSelection(),
  'fill-fg': () => editor.fillSelection(editor.fgColor),
  'fill-bg': () => editor.fillSelection(editor.bgColor),
  'swap-colors': () => { [editor.fgColor, editor.bgColor] = [editor.bgColor, editor.fgColor]; },
  'default-colors': () => { editor.fgColor = '#000000'; editor.bgColor = '#ffffff'; },
  'free-transform': () => { editor.setActiveTool('move'); editor.showTransformControls = true; },
  'image-size': () => { modals.imageSizeOpen = true; },
  'canvas-size': () => { modals.canvasSizeOpen = true; },
  'rotate-left': () => editor.rotateCanvas(-90),
  'rotate-right': () => editor.rotateCanvas(90),
  'flip-h': () => editor.flipCanvas(true),
  'flip-v': () => editor.flipCanvas(false),
  'add-layer': () => editor.addLayer(),
  'duplicate-layer': () => editor.duplicateLayer(editor.activeLayerId),
  'delete-layer': () => editor.deleteLayer(editor.activeLayerId),
  'layer-via-copy': () => editor.layerViaCopy(),
  'group': () => editor.groupLayers(),
  'ungroup': () => editor.ungroupLayers(),
  'clipping-mask': () => editor.toggleClipping(),
  'rasterize': () => editor.rasterizeLayer(),
  'layer-up': () => editor.moveLayerUp(editor.activeLayerId),
  'layer-down': () => editor.moveLayerDown(editor.activeLayerId),
  'edit-layer': () => editLayer(),
  'merge-down': () => editor.mergeDown(),
  'flatten': () => editor.flattenImage(),
  'layer-styles': () => { modals.blendingOptionsLayerId = editor.activeLayerId; modals.blendingOptionsOpen = true; },
  'mask-from-selection': () => editor.addLayerMaskFromSelection(),
  'mask-reveal-all': () => editor.addLayerMaskRevealAll(),
  'mask-hide-all': () => editor.addLayerMaskHideAll(),
  'mask-delete': () => editor.deleteLayerMask(),
  'mask-toggle': () => editor.toggleLayerMask(),
  'select-all': () => editor.selectAll(),
  'deselect': () => editor.deselect(),
  'select-inverse': () => editor.selectInverse(),
  'select-feather': () => selectionAmount('Feather', '5', px => editor.selectFeather(px)),
  'select-expand': () => selectionAmount('Expand', '10', px => editor.selectExpand(px)),
  'select-contract': () => selectionAmount('Contract', '10', px => editor.selectContract(px)),
  'brightness': () => { modals.brightnessOpen = true; },
  'levels': () => { modals.levelsOpen = true; },
  'curves': () => { modals.curvesOpen = true; },
  'hue-sat': () => { modals.hueSatOpen = true; },
  'invert': () => editor.invertLayer(),
  'zoom-in': () => editor.zoomIn(),
  'zoom-out': () => editor.zoomOut(),
  'fit-screen': () => editor.fitToScreen(),
  'zoom-100': () => editor.setZoomPreset(100),
  'toggle-mobile-quick-actions': () => ui.toggleMobileQuickActions(),
  'toggle-left': () => { const open = !(ui.quickActionsOpen || ui.brushPanelOpen); ui.quickActionsOpen = open; ui.brushPanelOpen = open; },
  'toggle-quick-actions': () => ui.toggleQuickActions(),
  'toggle-brush-panel': () => ui.toggleBrushPanel(),
  'toggle-right-sidebar': () => ui.toggleRightSidebar(),
  'toggle-histogram': () => ui.toggleHistogram(),
  'toggle-adjustments': () => ui.toggleAdjustments(),
  'toggle-layers': () => ui.toggleLayers(),
  'toggle-history': () => ui.toggleHistory(),
  'toggle-bottom-bar': () => ui.toggleBottomBar(),
  'toggle-pixel-grid': () => {
    ui.pixelGridOn = !ui.pixelGridOn;
    if (ui.pixelGridOn && editor.canvas.zoom < 800) ui.notify('The pixel grid appears at 800% zoom and above.', 'info');
  },
  'shortcuts': () => { modals.shortcutsOpen = true; },
  'about': () => { modals.aboutOpen = true; },
};

export const actionIds = Object.keys(actions);

export async function runAction(id: string): Promise<void> {
  if (id.startsWith('tool:')) editor.setActiveTool(id.slice(5) as ToolId);
  else if (id.startsWith('new-adjustment:')) await newAdjustmentLayer(id.slice(15));
  else if (id in effects) modals.effect = id;
  else await actions[id]?.();
}
