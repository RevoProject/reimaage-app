import type { QuickAction } from '../types/editor';

export const quickActions: QuickAction[] = [
  { id: 'crop', action: 'tool:crop', label: 'Crop', icon: 'Crop' },
  { id: 'resize', action: 'image-size', label: 'Resize', icon: 'Maximize2' },
  { id: 'rotate', action: 'rotate-right', label: 'Rotate', icon: 'RotateCw' },
  { id: 'levels', action: 'levels', label: 'Levels', icon: 'BarChart3' },
  { id: 'curves', action: 'curves', label: 'Curves', icon: 'TrendingUp' },
  { id: 'remove-bg', action: 'remove-bg', label: 'Remove BG', icon: 'Scissors' },
  { id: 'clarity', action: 'clarity', label: 'Clarity', icon: 'Sun' },
  { id: 'sharpen', action: 'unsharp-mask', label: 'Sharpen', icon: 'Triangle' },
  { id: 'denoise', action: 'reduce-noise', label: 'Denoise', icon: 'Volume2' },
];
