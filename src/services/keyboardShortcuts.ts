import { editor } from '../stores/editor.svelte';
import { modals } from '../stores/modals.svelte';
import { ui } from '../stores/ui.svelte';
import { openImageFile, openProjectFile } from './fileService';
import { deserializeProject } from './projectSerializer';
import { quickExportPng } from './exportService';

const isMac = typeof navigator !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
const mod = isMac ? 'Meta' : 'Control';

export function registerKeyboardShortcuts() {
  window.addEventListener('keydown', handleKeydown);
}

export function unregisterKeyboardShortcuts() {
  window.removeEventListener('keydown', handleKeydown);
}

function handleKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const ctrl = e.ctrlKey || e.metaKey;
  const shift = e.shiftKey;
  const key = e.key.toLowerCase();

  if (key === '[') {
    e.preventDefault();
    const current = editor.toolOptions.brush.size;
    editor.updateBrushSize(Math.max(1, Math.round(current * 0.8)));
    return;
  }
  if (key === ']') {
    e.preventDefault();
    const current = editor.toolOptions.brush.size;
    editor.updateBrushSize(Math.min(500, Math.round(current * 1.25)));
    return;
  }

  if (ctrl && key === 'o') { e.preventDefault(); handleOpen(); return; }
  if (ctrl && !shift && key === 's') { e.preventDefault(); handleSave(); return; }
  if (ctrl && shift && key === 's') { e.preventDefault(); handleSaveAs(); return; }
  if (ctrl && key === 'e') { e.preventDefault(); modals.exportOpen = true; return; }
  if (ctrl && !shift && key === 'z') { e.preventDefault(); editor.undo(); return; }
  if (ctrl && shift && key === 'z') { e.preventDefault(); editor.redo(); return; }
  if (ctrl && key === 'y') { e.preventDefault(); editor.redo(); return; }
  if (ctrl && key === '0') { e.preventDefault(); editor.fitToScreen(); return; }
  if (ctrl && key === '1') { e.preventDefault(); editor.setZoomPreset(100); return; }
  if (ctrl && (key === '=' || key === '+')) { e.preventDefault(); editor.zoomIn(); return; }
  if (ctrl && key === '-') { e.preventDefault(); editor.zoomOut(); return; }
  if (ctrl && key === 'n') { e.preventDefault(); modals.newProjectOpen = true; return; }

  if (!ctrl && !e.altKey) {
    const toolMap: Record<string, string> = {
      v: 'move', m: 'marquee', l: 'lasso', w: 'magic-wand',
      c: 'crop', i: 'eyedropper', b: 'brush', e: 'eraser',
      s: 'clone', t: 'text', u: 'shape', h: 'hand', z: 'zoom',
    };
    if (toolMap[key]) {
      editor.setActiveTool(toolMap[key] as any);
      return;
    }
  }

  if (key === ' ') {
    e.preventDefault();
    editor.setActiveTool('hand');
    return;
  }

  if (key === 'delete' || key === 'backspace') {
    if (editor.selectionRect) {
      editor.selectionRect = null;
    }
    return;
  }

  if (ctrl && key === 'a') {
    e.preventDefault();
    editor.selectionRect = { x: 0, y: 0, w: editor.canvas.width, h: editor.canvas.height };
    return;
  }

  if (ctrl && key === 'd') {
    e.preventDefault();
    editor.selectionRect = null;
    return;
  }

  if (ctrl && key === 'c' && !shift) {
    e.preventDefault();
    editor.copySelection();
    return;
  }
  if (ctrl && key === 'x') {
    e.preventDefault();
    editor.cutSelection();
    return;
  }
  if (ctrl && key === 'v' && !shift) {
    e.preventDefault();
    editor.pasteClipboard();
    return;
  }
}

async function handleOpen() {
  const img = await openImageFile();
  if (img) {
    editor.setProject(img.name, img.width, img.height, '#ffffff', undefined);
    editor.canvasImage = new Image();
    editor.canvasImage.src = img.canvas.toDataURL();
    editor.canvasImage.onload = () => {};
  }
}

async function handleSave() {
  const data = editor.getProjectData();
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${editor.projectName}.reevimg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  editor.projectModified = false;
}

async function handleSaveAs() {
  handleSave();
}
