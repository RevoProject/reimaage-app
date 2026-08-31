import type { Asset } from '../types/editor';

export const sampleAssets: Asset[] = [
  { id: 'a1', name: 'mountain-lake.psd', thumbnail: '', width: 3636, height: 2670 },
  { id: 'a2', name: 'forest.jpg', thumbnail: '', width: 1920, height: 1280 },
  { id: 'a3', name: 'city-street.jpg', thumbnail: '', width: 1920, height: 1080 },
  { id: 'a4', name: 'portrait.jpg', thumbnail: '', width: 800, height: 1000 },
  { id: 'a5', name: 'ocean-waves.jpg', thumbnail: '', width: 1920, height: 1280 },
];

export const adjustmentItems = [
  { id: 'brightness', label: 'Brightness', icon: 'Sun' },
  { id: 'levels', label: 'Levels', icon: 'BarChart3' },
  { id: 'curves', label: 'Curves', icon: 'TrendingUp' },
  { id: 'exposure', label: 'Exposure', icon: 'Aperture' },
  { id: 'vibrance', label: 'Vibrance', icon: 'Palette' },
  { id: 'hue-saturation', label: 'Hue/Saturation', icon: 'CircleDot' },
  { id: 'color-balance', label: 'Color Balance', icon: 'Scale' },
  { id: 'b&w', label: 'Black & White', icon: 'Contrast' },
  { id: 'photo-filter', label: 'Photo Filter', icon: 'Sparkles' },
  { id: 'channel-mixer', label: 'Channel Mixer', icon: 'Blend' },
];
