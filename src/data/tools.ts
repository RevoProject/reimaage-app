import type { Tool } from '../types/editor';

export const tools: Tool[] = [
  { id: 'move', label: 'Move', icon: 'Move', shortcut: 'V' },
  { id: 'marquee', label: 'Marquee', icon: 'SquareDashedBottom', shortcut: 'M' },
  { id: 'lasso', label: 'Lasso', icon: 'Lasso', shortcut: 'L' },
  { id: 'magic-wand', label: 'Magic Wand', icon: 'WandSparkles', shortcut: 'W' },
  { id: 'crop', label: 'Crop', icon: 'Crop', shortcut: 'C' },
  { id: 'eyedropper', label: 'Eyedropper', icon: 'Pipette', shortcut: 'I' },
  { id: 'brush', label: 'Brush', icon: 'Paintbrush', shortcut: 'B' },
  { id: 'eraser', label: 'Eraser', icon: 'Eraser', shortcut: 'E' },
  { id: 'clone', label: 'Clone Stamp', icon: 'Stamp', shortcut: 'S' },
  { id: 'healing', label: 'Healing Brush', icon: 'Bandage', shortcut: 'J' },
  { id: 'gradient', label: 'Gradient', icon: 'Blend', shortcut: 'G' },
  { id: 'bucket', label: 'Paint Bucket', icon: 'PaintBucket', shortcut: 'K' },
  { id: 'text', label: 'Text', icon: 'Type', shortcut: 'T' },
  { id: 'shape', label: 'Shape', icon: 'Pentagon', shortcut: 'U' },
  { id: 'hand', label: 'Hand', icon: 'Hand', shortcut: 'H' },
  { id: 'zoom', label: 'Zoom', icon: 'ZoomIn', shortcut: 'Z' },
];
