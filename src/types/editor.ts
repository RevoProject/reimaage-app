export type ToolId =
  | 'move'
  | 'marquee'
  | 'lasso'
  | 'magic-wand'
  | 'crop'
  | 'eyedropper'
  | 'brush'
  | 'eraser'
  | 'clone'
  | 'text'
  | 'shape'
  | 'hand'
  | 'zoom';

export interface Tool {
  id: ToolId;
  label: string;
  icon: string;
  shortcut?: string;
}

export type BlendMode = 'Normal' | 'Multiply' | 'Screen' | 'Overlay' | 'Darken' | 'Lighten' | 'Color Dodge' | 'Color Burn' | 'Hard Light' | 'Soft Light' | 'Difference' | 'Exclusion' | 'Hue' | 'Saturation' | 'Color' | 'Luminosity';

export interface LayerStyles {
  stroke?: { enabled: boolean; size: number; color: string; position: 'outside' | 'inside' | 'center' };
  innerShadow?: { enabled: boolean; angle: number; distance: number; size: number; color: string; opacity: number };
  innerGlow?: { enabled: boolean; size: number; spread: number; color: string; opacity: number; blendMode: BlendMode };
  colorOverlay?: { enabled: boolean; color: string; blendMode: BlendMode; opacity: number };
  outerGlow?: { enabled: boolean; size: number; spread: number; color: string; opacity: number; blendMode: BlendMode };
  dropShadow?: { enabled: boolean; angle: number; distance: number; size: number; spread: number; color: string; opacity: number };
}

export interface LayerMask {
  enabled: boolean;
  imageData: string;
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: BlendMode;
  type: 'image' | 'adjustment' | 'group';
  thumbnail?: string;
  children?: Layer[];
  imageData?: string;
  styles?: LayerStyles;
  cornerRadius: number;
  x: number;
  y: number;
  mask?: LayerMask;
  adjustments?: {
    brightness: number;
    contrast: number;
    saturation: number;
    exposure: number;
    grayscale: boolean;
    invert: boolean;
    hue: number;
    lightness: number;
    levels?: { inputBlack: number; inputMid: number; inputWhite: number };
    curves?: { points: { x: number; y: number }[] };
  };
}

export interface QuickAction {
  id: string;
  label: string;
  icon: string;
  description?: string;
}

export interface AdjustmentItem {
  id: string;
  label: string;
  icon: string;
}

export interface Asset {
  id: string;
  name: string;
  thumbnail: string;
  width: number;
  height: number;
}

export interface BrushSettings {
  preset: string;
  size: number;
  opacity: number;
  flow: number;
  hardness: number;
}

export interface CanvasState {
  zoom: number;
  panX: number;
  panY: number;
  fitToScreen: boolean;
  width: number;
  height: number;
  background: string;
}

export interface ProjectData {
  metadata: {
    name: string;
    version: string;
    created: string;
    modified: string;
  };
  canvas: {
    width: number;
    height: number;
    background: string;
  };
  layers: Layer[];
  drawCanvasDataUrl?: string;
  layerPixelData?: Record<string, string>;
}

export interface HistoryEntry {
  layers: Layer[];
  canvasWidth: number;
  canvasHeight: number;
  activeLayerId: string;
  layerCanvasesData?: Record<string, string>;
}

export interface SelectionState {
  type: 'none' | 'rectangle' | 'ellipse' | 'lasso' | 'polygon' | 'magic-wand' | null;
  mask: string | null;
  bounds: { x: number; y: number; width: number; height: number } | null;
  points?: { x: number; y: number }[];
}

export type SidebarTab = 'Layers' | 'Channels' | 'Paths';
export type AssetTab = 'Project' | 'Favorites';
