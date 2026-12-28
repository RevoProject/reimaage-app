import type { ProjectData, Layer } from '../types/editor';

export function serializeProject(data: ProjectData): string {
  return JSON.stringify(data, null, 2);
}

/** A project must never make the browser fetch something from the network. */
const isEmbeddedImage = (url: unknown) => typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(url);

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
    if (layer.mask?.imageData && !isEmbeddedImage(layer.mask.imageData)) throw new Error('Invalid project layer');
  }
  const pictures = [...Object.values(candidate.layerPixelData ?? {}), ...(candidate.paths ?? []).map(p => p?.imageData)];
  if (!pictures.every(isEmbeddedImage)) throw new Error('Invalid project image');
  return candidate as ProjectData;
}

export function createEmptyProject(name: string, width: number, height: number, bg: string = '#ffffff'): ProjectData {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 268435456) {
    throw new Error('Invalid canvas dimensions');
  }
  return {
    metadata: {
      name,
      version: '1.0',
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
    },
    canvas: {
      width,
      height,
      background: bg,
    },
    layers: [
      {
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
      },
    ],
  };
}

export function projectToBlob(data: ProjectData): Blob {
  const json = serializeProject(data);
  return new Blob([json], { type: 'application/json' });
}

export function getProjectExtension(): string {
  return '.reevimg';
}
