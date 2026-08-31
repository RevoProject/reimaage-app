export interface MenuItem {
  label: string;
  action: string;
  shortcut?: string;
  icon?: string;
  disabled?: boolean;
  type?: 'separator';
}

export interface MenuCategory {
  name: string;
  items: MenuItem[];
}

export const menuDefinitions: MenuCategory[] = [
  {
    name: 'File', items: [
      { label: 'New Project', action: 'new-project', shortcut: 'Ctrl+N' },
      { label: 'Open Image...', action: 'open-image', shortcut: 'Ctrl+O' },
      { label: 'Open Project...', action: 'open-project' },
      { label: 'Import Image as Layer...', action: 'import-layer' },
      { label: 'Import SVG as Layer...', action: 'import-svg' },
      { type: 'separator', label: '', action: '' },
      { label: 'Save Project', action: 'save', shortcut: 'Ctrl+S' },
      { label: 'Save Project As...', action: 'save-as', shortcut: 'Ctrl+Shift+S' },
      { type: 'separator', label: '', action: '' },
      { label: 'Export...', action: 'export', shortcut: 'Ctrl+E' },
      { label: 'Quick Export PNG', action: 'quick-export-png' },
      { label: 'Export as PSD Project', action: 'export-psd' },
    ]
  },
  {
    name: 'Edit', items: [
      { label: 'Undo', action: 'undo', shortcut: 'Ctrl+Z' },
      { label: 'Redo', action: 'redo', shortcut: 'Ctrl+Shift+Z' },
      { type: 'separator', label: '', action: '' },
      { label: 'Cut', action: 'cut' },
      { label: 'Copy', action: 'copy' },
      { label: 'Paste', action: 'paste' },
      { label: 'Delete', action: 'delete' },
      { type: 'separator', label: '', action: '' },
      { label: 'Select All', action: 'select-all', shortcut: 'Ctrl+A' },
      { label: 'Deselect', action: 'deselect', shortcut: 'Ctrl+D' },
    ]
  },
  {
    name: 'Image', items: [
      { label: 'Image Size...', action: 'image-size' },
      { label: 'Canvas Size...', action: 'canvas-size' },
      { type: 'separator', label: '', action: '' },
      { label: 'Rotate Left 90\u00b0', action: 'rotate-left' },
      { label: 'Rotate Right 90\u00b0', action: 'rotate-right' },
      { type: 'separator', label: '', action: '' },
      { label: 'Flip Horizontal', action: 'flip-h' },
      { label: 'Flip Vertical', action: 'flip-v' },
    ]
  },
  {
    name: 'Layer', items: [
      { label: 'Add Layer', action: 'add-layer' },
      { label: 'Duplicate Layer', action: 'duplicate-layer' },
      { label: 'Delete Layer', action: 'delete-layer' },
    ]
  },
  {
    name: 'Select', items: [
      { label: 'Select All', action: 'select-all' },
      { label: 'Deselect', action: 'deselect' },
      { label: 'Inverse', action: 'select-inverse' },
    ]
  },
  {
    name: 'Adjust', items: [
      { label: 'Brightness/Contrast', action: 'adjust-bc' },
      { label: 'Hue/Saturation', action: 'adjust-hs' },
      { label: 'Levels', action: 'adjust-levels' },
      { label: 'Curves', action: 'adjust-curves' },
      { label: 'Black & White', action: 'adjust-bw' },
      { label: 'Invert', action: 'adjust-invert' },
    ]
  },
  {
    name: 'Filter', items: [
      { label: 'Gaussian Blur', action: 'filter-blur' },
    ]
  },
  {
    name: 'View', items: [
      { label: 'Zoom In', action: 'zoom-in' },
      { label: 'Zoom Out', action: 'zoom-out' },
      { label: 'Fit to Screen', action: 'fit-screen' },
    ]
  },
  {
    name: 'Help', items: [
      { label: 'Keyboard Shortcuts', action: 'shortcuts' },
      { label: 'About ReImaage', action: 'about' },
    ]
  },
];
