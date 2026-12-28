/** Text drawn on a canvas so that it matches the editing field on screen. */
export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  italic: boolean;
  underline: boolean;
  vertical: boolean;
}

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
    wrapText(text, width, s => ctx.measureText(s).width).forEach((line, i) => {
      const middle = y + (i + 0.5) * step;
      if (style.underline) ctx.fillRect(x, middle + style.fontSize * 0.42, ctx.measureText(line).width, Math.max(1, style.fontSize / 16));
      put(line, x, middle);
    });
  }
  ctx.restore();
}
