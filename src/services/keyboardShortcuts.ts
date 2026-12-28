import { editor } from '../stores/editor.svelte';
import { pasteImage, runAction } from './actions';
import { tools } from '../data/tools';
import type { ToolId } from '../types/editor';

const toolKeys = new Map(tools.map(t => [t.shortcut?.toLowerCase(), t.id]));

/** Same keys as in Photoshop. A browser tab keeps Ctrl+N and Ctrl+T for itself; they work once the app is installed. */
const ctrlActions: Record<string, string> = {
  n: 'new-project', o: 'open-image', s: 'save', e: 'merge-down', j: 'layer-via-copy', g: 'group', t: 'free-transform',
  l: 'levels', m: 'curves', u: 'hue-sat', b: 'color-balance', i: 'invert', ']': 'layer-up', '[': 'layer-down', delete: 'fill-bg', backspace: 'fill-bg', z: 'undo', y: 'redo', x: 'cut', c: 'copy', v: 'paste',
  a: 'select-all', d: 'deselect', 0: 'fit-screen', 1: 'zoom-100', '=': 'zoom-in', '+': 'zoom-in', '-': 'zoom-out',
};
const ctrlShiftActions: Record<string, string> = {
  s: 'save-as', z: 'redo', '+': 'zoom-in', i: 'select-inverse', g: 'ungroup', e: 'flatten', n: 'add-layer', u: 'bw',
};
const ctrlAltActions: Record<string, string> = { i: 'image-size', c: 'canvas-size', g: 'clipping-mask' };
const ctrlAltShiftActions: Record<string, string> = { s: 'export', n: 'add-layer' };
/** Tools whose own opacity the number keys change. */
const opacityTools: Partial<Record<ToolId, string>> = {
  brush: 'brush', clone: 'brush', healing: 'brush', eraser: 'eraser', bucket: 'bucket', gradient: 'gradient',
};
const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

/** Tool to return to when the space bar is released. */
let toolBeforeSpace: ToolId | null = null;

export function registerKeyboardShortcuts() {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('keyup', handleKeyup);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('paste', handlePaste);
}

export function unregisterKeyboardShortcuts() {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('keyup', handleKeyup);
  window.removeEventListener('blur', handleBlur);
  window.removeEventListener('paste', handlePaste);
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !['range', 'checkbox', 'color', 'file'].includes(target.type);
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
}

function releaseSpace() {
  if (toolBeforeSpace) editor.activeTool = toolBeforeSpace;
  toolBeforeSpace = null;
}

function handleBlur() {
  releaseSpace();
  // Something else may be copied while the user is in another program.
  editor.clipboardFresh = false;
}

function handlePaste(e: ClipboardEvent) {
  if (isTyping(e.target) || document.querySelector('[role="dialog"]')) return;
  e.preventDefault();
  const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'));
  if (file) pasteImage(file);
  else editor.pasteClipboard();
}

function handleKeyup(e: KeyboardEvent) {
  if (e.key !== ' ' || !toolBeforeSpace) return;
  // Otherwise the release would also click the focused button.
  e.preventDefault();
  releaseSpace();
}

function handleKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || isTyping(e.target) || document.querySelector('[role="dialog"]')) return;
  // Alt turns letters into other characters on many keyboards.
  const key = e.altKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    // The browser answers with a paste event that also carries pictures copied in other programs.
    if (key === 'v' && !e.altKey && !editor.clipboardFresh) return;
    const action = (e.altKey ? (e.shiftKey ? ctrlAltShiftActions : ctrlAltActions) : e.shiftKey ? ctrlShiftActions : ctrlActions)[key];
    if (action) {
      e.preventDefault();
      runAction(action);
    }
    return;
  }
  if (e.altKey) {
    if (key === 'delete' || key === 'backspace') { e.preventDefault(); runAction('fill-fg'); }
    return;
  }

  if (key === ' ') {
    e.preventDefault();
    if (!e.repeat && !toolBeforeSpace && editor.activeTool !== 'hand') {
      toolBeforeSpace = editor.activeTool;
      editor.activeTool = 'hand';
    }
    return;
  }

  if (key === 'x' || key === 'd') { runAction(key === 'x' ? 'swap-colors' : 'default-colors'); return; }

  if (/^[0-9]$/.test(key) && !e.shiftKey) {
    // 1 to 9 stand for 10 to 90 percent, 0 for 100.
    const percent = (Number(key) || 10) * 10;
    const tool = opacityTools[editor.activeTool];
    if (tool) editor.updateToolOption(tool, 'opacity', percent);
    else editor.contextOpacity = percent;
    return;
  }

  if (key === '{' || key === '}') {
    e.preventDefault();
    const tool = editor.activeTool === 'eraser' ? 'eraser' : 'brush';
    const hardness = editor.toolOptions[tool].hardness + (key === '{' ? -25 : 25);
    editor.updateToolOption(tool, 'hardness', Math.max(0, Math.min(100, hardness)));
    return;
  }

  if (key === '[' || key === ']') {
    e.preventDefault();
    const tool = editor.activeTool === 'eraser' ? 'eraser' : 'brush';
    const size = editor.toolOptions[tool].size;
    // At least one pixel, so that small sizes can change too.
    const next = key === '[' ? Math.min(size - 1, Math.round(size * 0.8)) : Math.max(size + 1, Math.round(size * 1.25));
    editor.updateToolOption(tool, 'size', Math.max(1, Math.min(500, next)));
    return;
  }

  if (key === 'delete' || key === 'backspace') {
    e.preventDefault();
    runAction('delete');
    return;
  }

  if (key === 'enter' && editor.cropActive) {
    e.preventDefault();
    editor.applyCrop();
    return;
  }
  if (key === 'escape') {
    if (editor.cropActive) editor.cancelCrop();
    else if (editor.editingMaskLayerId) editor.stopMaskEditing();
    return;
  }

  if (arrows[key] && editor.activeTool === 'move' && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    editor.nudgeLayer(arrows[key][0] * step, arrows[key][1] * step);
    return;
  }

  const tool = toolKeys.get(key);
  if (tool && !e.shiftKey) editor.setActiveTool(tool);
}
