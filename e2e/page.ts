/** Helpers for the scenarios. Everything here runs inside the page, next to the application. */
import { editor } from '../src/stores/editor.svelte';
import { openFile } from '../src/services/actions';

type Scenario = () => Promise<string | void>;
const scenarios = new Map<string, Scenario>();
let problems: string[] = [];

export const scenario = (name: string, run: Scenario) => {
  scenarios.set(name, run);
};

/** Runs one scenario on a fresh page and returns what went wrong. */
export async function runScenario(name: string): Promise<string[]> {
  problems = [];
  await scenarios.get(name)!();
  return problems;
}

export const RED = [255, 0, 0, 255],
  BLUE = [0, 0, 255, 255],
  GREEN = [0, 255, 0, 255],
  WHITE = [255, 255, 255, 255];
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ok(condition: unknown, label: string) {
  if (!condition) problems.push(label);
}

export function eq(actual: any, expected: any, label: string, tolerance = 0) {
  const a = [actual].flat(),
    b = [expected].flat();
  const same =
    a.length === b.length &&
    a.every((v, i) => (typeof v === 'number' && typeof b[i] === 'number' ? Math.abs(v - b[i]) <= tolerance : v === b[i]));
  if (!same) problems.push(`${label}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`);
}

/** Pixel of the finished picture. */
export const px = (x: number, y: number) => [...editor.mainCanvas!.getContext('2d')!.getImageData(x, y, 1, 1).data];

export const $ = (selector: string): any => document.querySelector(selector);
export const $$ = (selector: string): any[] => [...document.querySelectorAll(selector)];
export const btn = (text: string, root: ParentNode = document): any =>
  [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text);

export async function menu(name: string, label: string) {
  $$('.menu-item')
    .find((b) => b.textContent.trim() === name)
    .click();
  await wait(40);
  $$('.dropdown-item')
    .find((b) => b.querySelector('.mi-label').textContent === label)
    .click();
  await wait(200);
}

/** Red picture with a blue top left quarter. */
export function mk(w: number, h: number, transparent = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (!transparent) {
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.fillStyle = '#0000ff';
  ctx.fillRect(0, 0, w / 2, h / 2);
  return c;
}

export const toFile = async (c: HTMLCanvasElement, name = 't.png', type = 'image/png') =>
  new File([(await new Promise<Blob | null>((r) => c.toBlob(r, type)))!], name, { type });
export const mkfile = (w: number, h: number, transparent = false, name = 't.png') => toFile(mk(w, h, transparent), name);

/** The next file dialog "chooses" this file. */
export function feedFile(file: File) {
  const original = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    HTMLInputElement.prototype.click = original;
    const data = new DataTransfer();
    data.items.add(file);
    this.files = data.files;
    this.dispatchEvent(new Event('change'));
  };
}

export async function img(w = 400, h = 200, transparent = false) {
  await openFile(await mkfile(w, h, transparent));
  await wait(200);
}

/** Screen position of a document point. */
export function at(x: number, y: number) {
  const r = $('.render-canvas').getBoundingClientRect();
  return { clientX: r.left + (x / editor.canvas.width) * r.width, clientY: r.top + (y / editor.canvas.height) * r.height };
}

export const pe = (type: string, x: number, y: number, options: PointerEventInit = {}, target: Element = $('.canvas-area')) =>
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', ...at(x, y), ...options }),
  );

export async function drag(x1: number, y1: number, x2: number, y2: number, options: PointerEventInit = {}, target?: Element) {
  pe('pointerdown', x1, y1, options, target);
  await wait(20);
  pe('pointermove', (x1 + x2) / 2, (y1 + y2) / 2, options);
  await wait(20);
  pe('pointermove', x2, y2, options);
  await wait(20);
  pe('pointerup', x2, y2, options);
  await wait(100);
}
export const click = (x: number, y: number, options?: PointerEventInit) => drag(x, y, x, y, options);

export async function key(k: string, options: KeyboardEventInit = {}) {
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...options }),
  );
  await wait(80);
}

export async function slide(selector: string, value: number | string) {
  const input = $(selector);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(150);
}

/** Files the application offered for download. */
export const saves: { name: string; blob: Promise<Blob> }[] = [];
HTMLAnchorElement.prototype.click = function () {
  if (this.download) saves.push({ name: this.download, blob: fetch(this.href).then((r) => r.blob()) });
};

export async function decode(blob: Blob) {
  const image = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  return { w: image.width, h: image.height, px: (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data] };
}
