import type { AdjustmentLayer } from 'ag-psd';
import { applyPhotoshop } from '../lib/photoshopColor';
import type { ProjectData, TextData } from '../types/editor';

/** A project must never make the browser fetch something from the network. */
const isEmbeddedImage = (url: unknown) => typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(url);

const isColor = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v);
const isNumber = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;

/** Text settings end up in the page's styles, so nothing but plain values may get through. */
function isValidText(text: unknown): text is TextData {
  const t = text as TextData;
  const s = t?.style;
  return !!s && typeof s === 'object' && typeof t.content === 'string' && t.content.length <= 100_000 && isNumber(t.width, 0, 1e6) &&
    Array.isArray(t.matrix) && t.matrix.length === 6 && t.matrix.every(n => isNumber(n, -1e6, 1e6)) &&
    typeof s.fontFamily === 'string' && s.fontFamily.length <= 200 && !/['"\\;:{}()<>\n]/.test(s.fontFamily) &&
    (s.align === undefined || ['left', 'center', 'right'].includes(s.align)) && isNumber(s.fontSize, 1, 5000) && /^[1-9]00$/.test(s.fontWeight) && isColor(s.color) && isColor(s.strokeColor) && isNumber(s.strokeWidth, 0, 1000);
}

function isValidAdjustment(a: AdjustmentLayer): boolean {
  try {
    applyPhotoshop(new Uint8ClampedArray([200, 100, 50, 255]), a);
    return true;
  } catch { return false; }
}

export function deserializeProject(json: string): ProjectData {
  if (typeof json !== 'string' || json.length > 500 * 1024 * 1024) throw new Error('Invalid project file');
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw new Error('Invalid project file'); }
  if (!data || typeof data !== 'object') throw new Error('Invalid project file');
  const candidate = data as Partial<ProjectData>;
  if (!candidate.metadata || typeof candidate.metadata.name !== 'string' ||
      !candidate.canvas || !Number.isInteger(candidate.canvas.width) || !Number.isInteger(candidate.canvas.height) ||
      candidate.canvas.width < 1 || candidate.canvas.height < 1 || candidate.canvas.width > 16384 || candidate.canvas.height > 16384 ||
      candidate.canvas.width * candidate.canvas.height > 268435456 || !Array.isArray(candidate.layers) || candidate.layers.length < 1 || candidate.layers.length > 1000) {
    throw new Error('Invalid project file');
  }
  for (const layer of candidate.layers) {
    if (!layer || typeof layer !== 'object' || typeof layer.id !== 'string' || typeof layer.name !== 'string' ||
        typeof layer.opacity !== 'number' || !Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 100) {
      throw new Error('Invalid project layer');
    }
    if (layer.adjustments?.exact && !isValidAdjustment(layer.adjustments.exact)) throw new Error('Invalid project adjustment');
    if (layer.text !== undefined && !isValidText(layer.text)) throw new Error('Invalid project text');
    if (layer.mask?.imageData && !isEmbeddedImage(layer.mask.imageData)) throw new Error('Invalid project layer');
  }
  const pictures = [...Object.values(candidate.layerPixelData ?? {}), ...(candidate.paths ?? []).map(p => p?.imageData)];
  if (!pictures.every(isEmbeddedImage)) throw new Error('Invalid project image');
  // Until 1.2 every normal group let its layers blend with those below, which is now a mode of its own.
  if (/^1\.[0-2]$/.test(String(candidate.metadata.version))) {
    for (const layer of candidate.layers) if (layer.type === 'group' && layer.blendMode === 'Normal') layer.blendMode = 'Pass Through';
  }
  return candidate as ProjectData;
}

export function projectToBlob(data: ProjectData): Blob {
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}
