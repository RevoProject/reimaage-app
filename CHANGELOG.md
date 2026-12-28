# Changelog

All notable changes to ReImaage will be documented in this file.

## [0.4.0] - 2026-12-28

### Added
- Opening and importing HEIC, TIFF, PDF, Illustrator (`.ai`) and CorelDRAW (`.cdr`) files; pages become layers
- Export to GIF, TIFF, BMP, ICO, PDF and SVG
- Bevel & Emboss, Satin and Gradient Overlay; blend modes for shadows and strokes; live preview in Layer Styles
- Dissolve, Linear Burn, Darker Color, Linear Dodge, Lighter Color, Vivid Light, Linear Light, Pin Light, Hard Mix, Subtract, Divide, and Pass Through for groups
- PSD: text stays editable, layer styles are exported, vector masks, shape and pattern fills, artboards, `.psb`, Lab and Duotone files

### Changed
- Projects are saved as PSD by default; New Project and Save As offer `.reevimg`
- Colors of imported PSD adjustment layers follow Photoshop's own formulas

### Fixed
- Groups in PSD files blend as in Photoshop; many files looked different
- SVG sizes in millimeters, inches and points

## [0.3.0] - 2026-12-28

### Added
- Editable text layers with alignment; they survive rotating, scaling, saving and reopening
- Layer groups, adjustment layers, clipping masks, selecting and moving several layers
- Healing Brush, Gradient, Paint Bucket; Clone Stamp can be aligned
- Polygonal Lasso; tolerance, contiguous and all layers for the Magic Wand; `Shift` and `Alt` while selecting; moving the outline of a selection
- Sepia and Vintage filters
- PSD: groups, adjustment layers, clipping and masks both ways, layer styles on import, and a message about anything that could not be imported
- Shortcuts known from Photoshop, renaming layers in place, pasting pictures from other programs
- Color adjustments on the graphics card for large pictures
- Browser tests and a GitHub Actions workflow

### Changed
- `Ctrl+E` merges down as in Photoshop; Export moved to `Ctrl+Alt+Shift+S`
- Clone Stamp keeps the distance to its source between strokes; turn off Aligned for the old behavior

### Fixed
- The text field was a few pixels off in Firefox; the brush preview was empty

### Removed
- Unfinished renderer classes and template icons that nothing used

## [0.2.0] - 2026-12-28

### Fixed
- Opened and dropped images are visible; Import as Layer adds a layer instead of replacing the project
- Adjustment dialogs no longer freeze the tab; Cancel restores the image, OK is one undo step
- Every stroke, text and shape can be undone; shapes no longer erase the layer
- Tools hit the pixel under the cursor at any zoom and pan; Fit to Screen fits
- Rotate, Flip, Image Size and Canvas Size (with anchor) change the layers
- Masks, elliptical selection, Magic Wand edges, soft brush color, layer lock and `Delete`
- Transparent export without the checkerboard
- Warning before unsaved changes are lost

### Added
- Function search in the top bar (`Ctrl+K`)
- Vibrance, Color Balance, Photo Filter, Channel Mixer, Unsharp Mask, Clarity, Reduce Noise, Twirl, Pixelate, Remove Background
- Layer styles, round corners, fill, merge, flatten, align, auto-select, transform box
- Channels, paths, favorites, asset thumbnails, brush flow and square tips
- PSD import and export
- Pinch zoom; the mobile menu now has the same functions as the desktop one
- Offline use, bundled Inter font (no Google Fonts request)
- Added images, favorites and uploaded fonts are remembered in this browser; right-click an image to remove it
- Unit tests

### Changed
- Levels, Curves and other adjustments work on pixel values instead of approximating with CSS filters
- `lucide-svelte` replaced with `@lucide/svelte`; dependencies updated (`pnpm audit`: 0)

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
