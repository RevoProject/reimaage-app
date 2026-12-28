/** Text layers between PSD files and ReImaage. */
import type { LayerTextData } from 'ag-psd';
import { measureText, textMatrix } from '../lib/text';
import { psdColor } from '../lib/photoshopColor';
import type { Layer, TextData, TextStyle } from '../types/editor';
import { hexToRgb } from '../lib/pixels';

/** From the top of our text to the first baseline, in font sizes. */
const BASELINE = 0.95;
const WEIGHTS: [RegExp, string][] = [[/thin|hairline/i, '100'], [/extra ?light|ultra ?light/i, '200'], [/semi ?bold|demi/i, '600'], [/extra ?bold|ultra ?bold|heavy/i, '800'],
  [/black/i, '900'], [/light/i, '300'], [/medium/i, '500'], [/bold/i, '700']];

/** "OpenSans-BoldItalic" is the name of a font file; browsers want family, weight and slant. */
export function fromFontName(name: string): { fontFamily: string; fontWeight: string; italic: boolean } {
  const [family, ...rest] = name.replace(/['"\\;:{}()<>\n]/g, '').split('-');
  const variant = rest.join(' ');
  return {
    fontFamily: family.replace(/PSMT$|PS$|MT$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim().slice(0, 200) || 'Inter',
    fontWeight: WEIGHTS.find(([pattern]) => pattern.test(variant))?.[1] ?? '400',
    italic: /italic|oblique/i.test(variant),
  };
}

/** Editable text for a layer whose own picture starts at x, y. Null when our text could not come close. */
export function fromPsdText(text: LayerTextData, x: number, y: number): { data: TextData; mixed: boolean } | null {
  const content = text.text.replace(/\r\n?|\u0003/g, '\n').slice(0, 100_000);
  const warped = text.warp?.style && text.warp.style !== 'none';
  if (!content.trim() || warped || text.textPath?.data.type === 1 || text.orientation === 'vertical') return null;
  const base = { ...text.style, ...text.styleRuns?.[0]?.style };
  const look = (s: typeof base) => JSON.stringify([s.font?.name, s.fontSize, s.fillColor, s.fauxBold, s.fauxItalic]);
  const mixed = !!text.styleRuns?.some(r => look({ ...text.style, ...r.style }) !== look(base));
  const font = fromFontName(base.font?.name ?? 'Inter');
  const align = { ...text.paragraphStyle, ...text.paragraphStyleRuns?.[0]?.style }.justification ?? 'left';
  const style: TextStyle = {
    ...font, fontWeight: base.fauxBold ? '700' : font.fontWeight, italic: font.italic || !!base.fauxItalic,
    fontSize: Math.min(5000, Math.max(1, base.fontSize ?? 12)),
    color: '#' + psdColor(base.fillColor).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''),
    strokeColor: '#000000', strokeWidth: 0, underline: !!base.underline, vertical: false,
    align: align.endsWith('center') ? 'center' : align.endsWith('right') ? 'right' : 'left',
  };
  const box = text.shapeType === 'box' ? text.boxBounds : undefined;
  const width = box?.length === 4 ? Math.max(1, box[2] - box[0]) : 0;
  const [a, b, c, d, e, f] = text.transform?.length === 6 ? text.transform : [1, 0, 0, 1, 0, 0];
  const block = width || measureText(content, style, 0).w;
  const left = box?.length === 4 ? box[0] : style.align === 'center' ? -block / 2 : style.align === 'right' ? -block : 0;
  // In a box the first line hangs from the top edge, elsewhere it stands on the clicked point.
  const top = box?.length === 4 ? box[1] - 0.15 * style.fontSize : -BASELINE * style.fontSize;
  const m = new DOMMatrix().translate(-x, -y).multiply(new DOMMatrix([a, b, c, d, e, f])).translate(left, top);
  const matrix = [m.a, m.b, m.c, m.d, m.e, m.f];
  return matrix.every(Number.isFinite) ? { data: { content, style, width, matrix }, mixed } : null;
}

/** Undefined for text that Photoshop would show differently: vertical or outlined. */
export function toPsdText(layer: Layer): LayerTextData | undefined {
  const { text } = layer;
  if (!text || text.style.vertical || text.style.strokeWidth > 0) return undefined;
  const { content, style, width } = text;
  const align = style.align ?? 'left';
  const [r, g, b] = hexToRgb(style.color);
  const block = width || measureText(content, style, 0).w;
  const m = textMatrix(layer, text).translate(
    width ? 0 : align === 'center' ? block / 2 : align === 'right' ? block : 0, (width ? 0.15 : BASELINE) * style.fontSize);
  const weight = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' }[style.fontWeight] ?? '';
  const variant = weight + (style.italic ? 'Italic' : '') || 'Regular';
  return {
    text: content, transform: [m.a, m.b, m.c, m.d, m.e, m.f], antiAlias: 'smooth',
    ...(width ? { shapeType: 'box' as const, boxBounds: [0, 0, width, measureText(content, style, width).h] } : { shapeType: 'point' as const }),
    style: { font: { name: `${style.fontFamily.replace(/ /g, '')}-${variant}` }, fontSize: style.fontSize, fillColor: { r, g, b }, underline: style.underline },
    paragraphStyle: { justification: align },
  };
}
