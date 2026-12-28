import type { Layer, TextData, TextStyle } from '../types/editor';
import { validateDimensions } from '../services/imageUtils';
import { makeCanvas } from './rendering/composite';

/** Text drawn on a canvas so that it matches the editing field on screen. */
const LINE_HEIGHT = 1.2;
const setFont = (ctx: CanvasRenderingContext2D, s: TextStyle) => {
  ctx.font = `${s.italic ? 'italic ' : ''}${s.fontWeight} ${s.fontSize}px "${s.fontFamily}"`;
};

/** Splits text into lines; a width of 0 means that only Enter starts a new line. */
export function wrapText(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of width > 0 ? paragraph.split(/(?<= )/) : [paragraph]) {
      if (line && width > 0 && measure((line + word).trimEnd()) > width) { lines.push(line.trimEnd()); line = ''; }
      line += word;
      // A word wider than the box is broken between letters.
      while (width > 0 && measure(line.trimEnd()) > width && line.trimEnd().length > 1) {
        let n = line.length - 1;
        while (n > 1 && measure(line.slice(0, n)) > width) n--;
        lines.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
    lines.push(line);
  }
  return lines;
}

let scratch: CanvasRenderingContext2D | null = null;

export function measureText(text: string, style: TextStyle, width: number): { w: number; h: number } {
  scratch ??= document.createElement('canvas').getContext('2d')!;
  setFont(scratch, style);
  const step = style.fontSize * LINE_HEIGHT;
  if (style.vertical) {
    const columns = text.split('\n');
    return { w: columns.length * step, h: Math.max(...columns.map(c => [...c].length)) * step };
  }
  const lines = wrapText(text, width, s => scratch!.measureText(s).width);
  return { w: Math.max(...lines.map(l => scratch!.measureText(l).width)), h: lines.length * step };
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, style: TextStyle, x: number, y: number, width: number): void {
  ctx.save();
  setFont(ctx, style);
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = style.color;
  ctx.strokeStyle = style.strokeColor;
  ctx.lineWidth = style.strokeWidth;
  const step = style.fontSize * LINE_HEIGHT;
  const put = (s: string, px: number, py: number) => {
    if (style.strokeWidth > 0) ctx.strokeText(s, px, py);
    ctx.fillText(s, px, py);
  };
  if (style.vertical) {
    ctx.textAlign = 'center';
    text.split('\n').forEach((column, c) => [...column].forEach((letter, i) => put(letter, x + (c + 0.5) * step, y + (i + 0.5) * step)));
  } else {
    const lines = wrapText(text, width, s => ctx.measureText(s).width);
    const widths = lines.map(line => ctx.measureText(line).width);
    const block = width || Math.max(...widths);
    lines.forEach((line, i) => {
      const middle = y + (i + 0.5) * step;
      const left = x + (style.align === 'center' ? (block - widths[i]) / 2 : style.align === 'right' ? block - widths[i] : 0);
      if (style.underline) ctx.fillRect(left, middle + style.fontSize * 0.42, widths[i], Math.max(1, style.fontSize / 16));
      put(line, left, middle);
    });
  }
  ctx.restore();
}

/** Matrix from text coordinates to the document. */
export function textMatrix(layer: Pick<Layer, 'x' | 'y'>, text: TextData): DOMMatrix {
  return new DOMMatrix().translate(layer.x, layer.y).multiply(new DOMMatrix(text.matrix));
}

/** Draws the text on a canvas just large enough for it. The matrix leads from text coordinates to the document. */
export function renderText(text: Omit<TextData, 'matrix'>, matrix: DOMMatrix): { canvas: HTMLCanvasElement; x: number; y: number; text: TextData } {
  const { content, style, width } = text;
  const size = measureText(content, style, width);
  // Italics, accents and outlines reach outside of the measured box.
  const pad = style.fontSize * 0.4 + style.strokeWidth;
  const corners = [[-pad, -pad], [size.w + pad, -pad], [-pad, size.h + pad], [size.w + pad, size.h + pad]]
    .map(([x, y]) => matrix.transformPoint({ x, y }));
  const left = Math.floor(Math.min(...corners.map(p => p.x))), top = Math.floor(Math.min(...corners.map(p => p.y)));
  const w = Math.max(1, Math.ceil(Math.max(...corners.map(p => p.x))) - left), h = Math.max(1, Math.ceil(Math.max(...corners.map(p => p.y))) - top);
  validateDimensions(w, h);
  const local = new DOMMatrix().translate(-left, -top).multiply(matrix);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(local);
  drawText(ctx, content, style, 0, 0, width);
  return { canvas, x: left, y: top, text: { content, style: { ...style }, width, matrix: [local.a, local.b, local.c, local.d, local.e, local.f] } };
}
