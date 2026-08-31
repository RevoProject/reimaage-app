import type { ProjectData, Layer } from '../types/editor';

export function serializeProject(data: ProjectData): string {
  return JSON.stringify(data, null, 2);
}

export function deserializeProject(json: string): ProjectData {
  const data = JSON.parse(json);
  if (!data.metadata || !data.canvas || !data.layers) {
    throw new Error('Invalid project file');
  }
  return data as ProjectData;
}

export function createEmptyProject(name: string, width: number, height: number, bg: string = '#ffffff'): ProjectData {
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
