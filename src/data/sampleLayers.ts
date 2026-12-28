import type { Layer } from '../types/editor';

/** Layers of a new or flattened document. */
export const sampleLayers: Layer[] = [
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
];
