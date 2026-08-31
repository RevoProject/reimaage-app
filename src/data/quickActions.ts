import type { QuickAction } from '../types/editor';

export const quickActions: QuickAction[] = [
  { id: 'crop', label: 'Crop', icon: 'Crop' },
  { id: 'resize', label: 'Resize', icon: 'Maximize2' },
  { id: 'rotate', label: 'Rotate', icon: 'RotateCw' },
  { id: 'levels', label: 'Levels', icon: 'BarChart3' },
  { id: 'curves', label: 'Curves', icon: 'TrendingUp' },
  { id: 'remove-bg', label: 'Remove BG', icon: 'Scissors' },
  { id: 'clarity', label: 'Clarity', icon: 'Sun' },
  { id: 'sharpen', label: 'Sharpen', icon: 'Triangle' },
  { id: 'denoise', label: 'Denoise', icon: 'Volume2' },
];
