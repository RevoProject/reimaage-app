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
  /** Document-sized mask; its alpha channel is the layer's visibility. Never edited in place once stored. */
  canvas?: HTMLCanvasElement;
  /** Serialized form, used only inside project files. */
  imageData?: string;
}

export interface Adjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  /** In stops (EV). */
  exposure: number;
  grayscale: boolean;
  invert: boolean;
  hue: number;
  lightness: number;
  levels?: { inputBlack: number; inputMid: number; inputWhite: number };
  curves?: { points: { x: number; y: number }[] };
  vibrance?: number;
  colorBalance?: { red: number; green: number; blue: number };
  /** Channel weights in percent for the monochrome conversion. */
  bw?: { red: number; green: number; blue: number };
  photoFilter?: { color: string; density: number };
  /** Row-major 3x3 matrix in percent. */
  channelMixer?: number[];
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
  adjustments?: Adjustments;
  /** Opacity of the layer's own pixels; layer styles are not affected. */
  fill?: number;
}

export interface QuickAction {
  id: string;
  /** Command run by the button, see services/actions.ts. */
  action: string;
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
  file: File;
  name: string;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  favorite: boolean;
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
  paths?: { id: string; name: string; imageData: string }[];
}

/** A selection saved for later use. */
export interface SavedPath {
  id: string;
  name: string;
  mask: HTMLCanvasElement;
}

/** State before an operation. Canvases are shared, never copied: an edit always replaces the canvas it changes. */
export interface HistoryEntry {
  label: string;
  /** Consecutive entries with the same key within a short time are merged. */
  key?: string;
  time: number;
  layers: Layer[];
  width: number;
  height: number;
  background: string;
  activeLayerId: string;
  canvases: Map<string, HTMLCanvasElement>;
  paths: SavedPath[];
}

export interface Bounds { x: number; y: number; width: number; height: number }

export interface SelectionState {
  /** 'mask' is any shape that is not one of the simple ones. */
  type: 'rectangle' | 'ellipse' | 'lasso' | 'mask' | null;
  /** Document-sized; alpha is how strongly a pixel is selected. */
  mask: HTMLCanvasElement | null;
  bounds: Bounds | null;
  points: { x: number; y: number }[];
}

export type SidebarTab = 'Layers' | 'Channels' | 'Paths';
export type AssetTab = 'Project' | 'Favorites';
