/** The application menu, shared by the desktop bar, the mobile menu and function search. */
import {
  Undo2, Redo2, FolderOpen, Save, Download, FilePlus, FolderInput, CopyPlus, ImageDown, X, FileImage,
  Scissors, ClipboardPaste, Trash2, RectangleHorizontal, MousePointer2, Maximize, RotateCcw, RotateCw, FlipHorizontal2, FlipVertical2,
  Layers, Plus, Copy, Trash, ZoomIn, ZoomOut, Maximize2, PanelLeftClose, PanelRightClose, PanelBottomClose, Keyboard, Info, Monitor,
  Sun, Contrast, SlidersHorizontal, Eye, Droplets, Palette, Blend, CircleDot, Filter, Grid, SquareDashedBottom, EyeOff, Columns2,
  LayoutDashboard, History, Sparkles,
} from '@lucide/svelte';

export interface MenuItem {
  label: string;
  action?: string;
  shortcut?: string;
  icon?: any;
  type?: 'separator';
  children?: MenuItem[];
  /** Controls panels that exist only in the desktop layout. */
  desktopOnly?: boolean;
  mobileOnly?: boolean;
}

export interface MenuCategory {
  name: string;
  items: MenuItem[];
  desktopOnly?: boolean;
}

const separator: MenuItem = { type: 'separator', label: '' };

export const menuDefinitions: MenuCategory[] = [
  { name: 'File', items: [
    { label: 'New Project', action: 'new-project', icon: FilePlus, shortcut: 'Ctrl+N' },
    { label: 'Open Image...', action: 'open-image', icon: FolderInput, shortcut: 'Ctrl+O' },
    { label: 'Open Project...', action: 'open-project', icon: FolderOpen },
    { label: 'Import Image as Layer...', action: 'import-layer', icon: FolderInput },
    { label: 'Import SVG as Layer...', action: 'import-svg', icon: FolderInput },
    { label: 'Import PSD (Experimental)...', action: 'import-psd', icon: FolderInput },
    separator,
    { label: 'Save Project', action: 'save', icon: Save, shortcut: 'Ctrl+S' },
    { label: 'Save Project As...', action: 'save-as', icon: CopyPlus, shortcut: 'Ctrl+Shift+S' },
    separator,
    { label: 'Export...', action: 'export', icon: Download, shortcut: 'Ctrl+E' },
    { label: 'Quick Export PNG', action: 'quick-export-png', icon: ImageDown },
    { label: 'Export as PSD Project', action: 'export-psd', icon: FileImage },
    separator,
    { label: 'Close Project', action: 'close', icon: X },
  ] },
  { name: 'Edit', items: [
    { label: 'Undo', action: 'undo', icon: Undo2, shortcut: 'Ctrl+Z' },
    { label: 'Redo', action: 'redo', icon: Redo2, shortcut: 'Ctrl+Shift+Z' },
    separator,
    { label: 'Cut', action: 'cut', icon: Scissors, shortcut: 'Ctrl+X' },
    { label: 'Copy', action: 'copy', icon: Copy, shortcut: 'Ctrl+C' },
    { label: 'Paste', action: 'paste', icon: ClipboardPaste, shortcut: 'Ctrl+V' },
    { label: 'Delete', action: 'delete', icon: Trash2, shortcut: 'Del' },
    separator,
    { label: 'Select All', action: 'select-all', icon: RectangleHorizontal, shortcut: 'Ctrl+A' },
    { label: 'Deselect', action: 'deselect', icon: MousePointer2, shortcut: 'Ctrl+D' },
  ] },
  { name: 'Image', items: [
    { label: 'Image Size...', action: 'image-size', icon: Maximize },
    { label: 'Canvas Size...', action: 'canvas-size', icon: Maximize2 },
    separator,
    { label: 'Rotate Left 90°', action: 'rotate-left', icon: RotateCcw },
    { label: 'Rotate Right 90°', action: 'rotate-right', icon: RotateCw },
    separator,
    { label: 'Flip Horizontal', action: 'flip-h', icon: FlipHorizontal2 },
    { label: 'Flip Vertical', action: 'flip-v', icon: FlipVertical2 },
  ] },
  { name: 'Layer', items: [
    { label: 'Add Layer', action: 'add-layer', icon: Plus },
    { label: 'Duplicate Layer', action: 'duplicate-layer', icon: Copy },
    { label: 'Delete Layer', action: 'delete-layer', icon: Trash },
    { label: 'Layer Styles...', action: 'layer-styles', icon: Sparkles },
    separator,
    { label: 'Mask', children: [
      { label: 'Add Mask (Reveal All)', action: 'mask-reveal-all' },
      { label: 'Add Mask (Hide All)', action: 'mask-hide-all' },
      { label: 'Delete Mask', action: 'mask-delete' },
      { label: 'Enable/Disable Mask', action: 'mask-toggle' },
    ] },
    separator,
    { label: 'Merge Down', action: 'merge-down', icon: Layers },
    { label: 'Flatten Image', action: 'flatten', icon: Layers },
  ] },
  { name: 'Select', items: [
    { label: 'All', action: 'select-all', icon: RectangleHorizontal, shortcut: 'Ctrl+A' },
    { label: 'Deselect', action: 'deselect', icon: MousePointer2, shortcut: 'Ctrl+D' },
    { label: 'Inverse', action: 'select-inverse', icon: SquareDashedBottom },
    separator,
    { label: 'Feather...', action: 'select-feather', icon: MousePointer2 },
    { label: 'Expand...', action: 'select-expand', icon: MousePointer2 },
    { label: 'Contract...', action: 'select-contract', icon: MousePointer2 },
    separator,
    { label: 'Add Mask from Selection', action: 'mask-from-selection', icon: Layers },
  ] },
  { name: 'Adjust', items: [
    { label: 'Brightness/Contrast...', action: 'brightness', icon: Sun },
    { label: 'Levels...', action: 'levels', icon: SlidersHorizontal },
    { label: 'Curves...', action: 'curves', icon: Eye },
    { label: 'Exposure...', action: 'exposure', icon: CircleDot },
    separator,
    { label: 'Vibrance...', action: 'vibrance', icon: Droplets },
    { label: 'Hue/Saturation...', action: 'hue-sat', icon: Palette },
    { label: 'Color Balance...', action: 'color-balance', icon: Blend },
    { label: 'Channel Mixer...', action: 'channel-mixer', icon: SlidersHorizontal },
    separator,
    { label: 'Black & White...', action: 'bw', icon: EyeOff },
    { label: 'Photo Filter...', action: 'photo-filter', icon: Filter },
    { label: 'Invert', action: 'invert', icon: Contrast },
  ] },
  { name: 'Filter', items: [
    { label: 'Blur', children: [{ label: 'Gaussian Blur...', action: 'gaussian-blur' }] },
    { label: 'Sharpen', children: [{ label: 'Unsharp Mask...', action: 'unsharp-mask' }, { label: 'Clarity...', action: 'clarity' }] },
    { label: 'Noise', children: [{ label: 'Reduce Noise...', action: 'reduce-noise' }] },
    separator,
    { label: 'Distort', children: [{ label: 'Twirl...', action: 'twirl' }] },
    { label: 'Stylize', children: [{ label: 'Pixelate...', action: 'pixelate' }] },
    separator,
    { label: 'Remove Background...', action: 'remove-bg', icon: Scissors },
  ] },
  { name: 'View', items: [
    { label: 'Quick Actions', action: 'toggle-mobile-quick-actions', mobileOnly: true },
    { label: 'Zoom In', action: 'zoom-in', icon: ZoomIn, shortcut: 'Ctrl+=' },
    { label: 'Zoom Out', action: 'zoom-out', icon: ZoomOut, shortcut: 'Ctrl+-' },
    { label: 'Fit Canvas', action: 'fit-screen', icon: Maximize2, shortcut: 'Ctrl+0' },
    { label: '100%', action: 'zoom-100', icon: Monitor, shortcut: 'Ctrl+1' },
    { ...separator, desktopOnly: true },
    { label: 'Toggle Left Panel', action: 'toggle-left', icon: PanelLeftClose, desktopOnly: true },
    { label: 'Toggle Right Panel', action: 'toggle-right-sidebar', icon: PanelRightClose, desktopOnly: true },
    { label: 'Toggle Bottom Panel', action: 'toggle-bottom-bar', icon: PanelBottomClose, desktopOnly: true },
    separator,
    { label: 'Pixel Grid', action: 'toggle-pixel-grid', icon: Grid },
  ] },
  { name: 'Window', desktopOnly: true, items: [
    { label: 'Quick Actions', action: 'toggle-quick-actions', icon: SquareDashedBottom },
    { label: 'Brush Panel', action: 'toggle-brush-panel', icon: CircleDot },
    separator,
    { label: 'Right Sidebar', action: 'toggle-right-sidebar', icon: Columns2 },
    { label: 'Histogram', action: 'toggle-histogram', icon: LayoutDashboard },
    { label: 'Adjustments', action: 'toggle-adjustments', icon: SlidersHorizontal },
    { label: 'Layers', action: 'toggle-layers', icon: Layers },
    { label: 'History', action: 'toggle-history', icon: History },
    separator,
    { label: 'Bottom Bar', action: 'toggle-bottom-bar', icon: PanelBottomClose },
  ] },
  { name: 'Help', items: [
    { label: 'Keyboard Shortcuts', action: 'shortcuts', icon: Keyboard },
    { label: 'About ReImaage', action: 'about', icon: Info },
  ] },
];
