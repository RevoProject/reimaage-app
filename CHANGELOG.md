# Changelog

All notable changes to ReImaage will be documented in this file.

## [0.1.0] - 2026-09-01

### Core Editor
- Per-layer independent pixel data architecture
- Canvas2D rendering with blend modes (16 modes) and CSS filter adjustments
- Brush, Eraser, Clone Stamp, Text, Shape tools
- Move, Transform, Crop tools
- Rectangular, Elliptical, Lasso, Magic Wand selections
- Selection operations: Replace, Add, Subtract, Intersect
- Selection-constrained editing (brush, eraser, clone stamp)

### Layer System
- Per-layer pixel canvases with independent content
- Layer add, duplicate, delete, rename, reorder (drag & drop)
- Layer visibility and opacity
- Layer blending options (16 blend modes)
- Layer masks with Reveal/Hide painting
- Real layer thumbnails from actual content
- Round corners per layer (stored, not yet rendered)

### Adjustments (Non-destructive)
- Brightness / Contrast
- Hue / Saturation
- Levels (histogram-based)
- Curves (interactive bezier editor)
- Exposure
- Black & White
- Invert

### Selection Engine
- Rectangular marquee
- Elliptical marquee
- Freehand lasso
- Magic Wand (Web Worker-based flood fill)
- Selection mask compositing (Add/Subtract/Intersect)
- Selection operations: Feather, Expand, Contract, Inverse
- Selection → Layer Mask

### Import/Export
- Open PNG, JPEG, WebP images
- Import SVG as raster layer
- Import image as new layer
- Export PNG (lossless)
- Export JPEG (quality 1-100)
- Export WebP (quality 1-100)
- Save/Open .reevimg project format
- Legacy .reimage backward compatibility
- Quick Export PNG

### History & Recovery
- Undo/Redo with per-layer canvas snapshots
- 256MB memory budget with automatic eviction
- History panel with click-to-jump
- IndexedDB project recovery (auto-save + restore prompt)
- localStorage UI state persistence

### Desktop UI
- Application menu bar with 10 categories
- Context-sensitive tool options bar
- Left toolbar with 13 tools (dynamic icons)
- Right sidebar: Histogram, Adjustments, Layers, History
- Bottom asset bar
- Responsive zoom controls (1%-3200%)
- Color picker with viewport-aware positioning
- Themed modals (Input, Confirm, Alert, About)

### Mobile UI
- Application top bar with logo + menu
- Expandable menu with 9 categories
- Vertical tool rail
- Layers drawer with drag reorder + action grid
- Responsive from 320px to 600px+
- Touch-friendly controls (44px minimum targets)
- No horizontal overflow at any viewport width
- Pointer Events for cross-device compatibility

### Keyboard Shortcuts
- Ctrl+C/X/V for clipboard
- Ctrl+Z/Ctrl+Shift+Z for undo/redo
- Ctrl+O/S/E/N for file operations
- Ctrl+0/1 for zoom
- [ ] for brush size
- All tool shortcuts (V/M/L/W/C/I/B/E/S/T/U/H/Z)
- Space for hand tool

### Architecture
- Renderer abstraction (Canvas2D, WebGL2, WebGPU placeholders)
- Web Workers for selection processing
- Render batching via requestAnimationFrame
- Performance instrumentation
- Shared menu definitions
