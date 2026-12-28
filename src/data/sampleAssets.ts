import type { AdjustmentItem } from '../types/editor';

export const adjustmentItems: AdjustmentItem[] = [
  { id: 'brightness', label: 'Brightness', icon: 'Sun' },
  { id: 'levels', label: 'Levels', icon: 'BarChart3' },
  { id: 'curves', label: 'Curves', icon: 'TrendingUp' },
  { id: 'exposure', label: 'Exposure', icon: 'Aperture' },
  { id: 'vibrance', label: 'Vibrance', icon: 'Palette' },
  { id: 'hue-sat', label: 'Hue/Saturation', icon: 'CircleDot' },
  { id: 'color-balance', label: 'Color Balance', icon: 'Scale' },
  { id: 'bw', label: 'Black & White', icon: 'Contrast' },
  { id: 'photo-filter', label: 'Photo Filter', icon: 'Sparkles' },
  { id: 'channel-mixer', label: 'Channel Mixer', icon: 'Blend' },
];
