import { editor } from '../stores/editor.svelte';
import { runAction } from './actions';
import { tools } from '../data/tools';
import type { ToolId } from '../types/editor';

const toolKeys = new Map(tools.map(t => [t.shortcut?.toLowerCase(), t.id]));

const ctrlActions: Record<string, string> = {
  n: 'new-project', o: 'open-image', s: 'save', e: 'export', z: 'undo', y: 'redo', x: 'cut', c: 'copy', v: 'paste',
  a: 'select-all', d: 'deselect', 0: 'fit-screen', 1: 'zoom-100', '=': 'zoom-in', '+': 'zoom-in', '-': 'zoom-out',
};
const ctrlShiftActions: Record<string, string> = { s: 'save-as', z: 'redo', '+': 'zoom-in' };
const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

/** Tool to return to when the space bar is released. */
let toolBeforeSpace: ToolId | null = null;

export function registerKeyboardShortcuts() {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('keyup', handleKeyup);
  window.addEventListener('blur', releaseSpace);
}

export function unregisterKeyboardShortcuts() {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('keyup', handleKeyup);
  window.removeEventListener('blur', releaseSpace);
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

function handleKeyup(e: KeyboardEvent) {
  if (e.key !== ' ' || !toolBeforeSpace) return;
  // Otherwise the release would also click the focused button.
  e.preventDefault();
  releaseSpace();
}

function handleKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || isTyping(e.target) || document.querySelector('[role="dialog"]')) return;
  const key = e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    const action = e.altKey ? undefined : (e.shiftKey ? ctrlShiftActions : ctrlActions)[key];
    if (action) {
      e.preventDefault();
      runAction(action);
    }
    return;
  }
  if (e.altKey) return;

  if (key === ' ') {
    e.preventDefault();
    if (!e.repeat && !toolBeforeSpace && editor.activeTool !== 'hand') {
      toolBeforeSpace = editor.activeTool;
      editor.activeTool = 'hand';
    }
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
