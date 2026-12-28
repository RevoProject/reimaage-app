# ReImaage

**Web-based privacy-first image editor** with per-layer editing, non-destructive adjustments, layer masks, selections, and multi-format export.

Made with ❤️ in Poland for the European Union.

> **Offline-first** — ReImaage runs entirely in your browser. No data leaves your device.
> All editing, export, and project storage happens locally.

## License

ReImaage is licensed under the **European Union Public Licence v. 1.2 (EUPL-1.2)**.
See [LICENSE](LICENSE) for the full text, or read it at [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017D0863).

SPDX identifier: `EUPL-1.2`

## Features

- Per-layer independent pixel editing
- Brush, Eraser, Clone Stamp, Text, and Shape tools
- Rectangular, Elliptical, Lasso, and Magic Wand selections
- Selection Add, Subtract, Intersect operations
- Layer masks with Reveal/Hide painting modes
- Non-destructive adjustments: Brightness, Contrast, Saturation, Hue, Exposure, Vibrance, Levels, Curves, Color Balance, Photo Filter, Channel Mixer, B&W, Invert
- Filters: Gaussian Blur, Unsharp Mask, Clarity, Reduce Noise, Twirl, Pixelate
- Remove Background by color, for plain backgrounds (starts from the image corners; not AI)
- Layer styles: strokes, shadows, glows, overlays, bevel; round corners
- 16 blend modes per layer
- Clip/Copy/Paste workflow
- Transform controls (move, resize, rotate)
- Crop tool with aspect ratio presets
- Undo/Redo with named steps (40 steps, 256 MB)
- Export PNG, JPEG (quality), WebP (quality)
- Save/Open native `.reevimg` project format
- Import and export layered PSD (pixels, masks, opacity, blend modes; text and styles become pixels)
- Project recovery via IndexedDB
- Responsive desktop and mobile layouts
- Touch-friendly mobile editor
- Keyboard shortcuts
- Real layer thumbnails
- Pixel grid at high zoom (800%+)
- Web Worker for filters and selection operations
- Works offline after the first visit (production build)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Svelte 5 + TypeScript + Vite |
| Rendering | Canvas2D (inline), WebGL2 architecture (future) |
| Workers | Web Worker for filters and selections |
| Persistence | IndexedDB (recovery, added images and fonts), localStorage (UI state) |
| Icons | Lucide Svelte |
| Build | Vite + Svelte plugin |
| PSD | ag-psd, loaded on first use |
| Testing | Vitest (unit), svelte-check (typecheck) |

## Quick Start

```bash
pnpm install
pnpm dev              # → http://localhost:5173
```

## Build

```bash
pnpm build            # → dist/
pnpm check            # → typecheck
pnpm test             # → unit tests
```

## Project Structure

```
├── src/
│   ├── components/
│   │   ├── editor/           # CanvasWorkspace, LayerItem, ToolOptions, ColorPicker, ContextMenu
│   │   ├── layout/           # TopBar, LeftToolbar, RightSidebar, DesktopEditor, MobileEditor
│   │   ├── panels/           # LayersPanel, BrushPanel, AdjustmentsPanel, HistoryPanel
│   │   └── modals/           # Export, NewProject, Levels, Curves, About, Input, Recovery
│   ├── stores/               # editor.svelte.ts (central state), ui.svelte.ts, modals.svelte.ts
│   ├── services/             # export, file I/O, keyboard shortcuts, image processing
│   ├── lib/
│   │   ├── rendering/        # Renderer abstraction (Canvas2D, WebGL2, WebGPU placeholders)
│   │   ├── workers/          # Web Worker for selection operations
│   │   ├── layers/           # Layer thumbnail generation
│   │   └── persistence/      # IndexedDB project recovery, autosave
│   ├── data/                 # Menu definitions, sample layers, tools
│   ├── types/                # TypeScript interfaces
│   └── app.css               # Global dark theme styles
├── PLAN.md                   # Feature implementation roadmap
├── FINAL_STATUS_REPORT.md    # v0.1.0 release status
├── P9_IMPLEMENTATION_REPORT.md
├── LICENSE                   # EUPL-1.2
└── README.md                 # This file
```

## Architecture

### Per-Layer Editing Model

Each raster layer owns an independent `HTMLCanvasElement` stored in `editor.layerCanvases` (a `Map<string, HTMLCanvasElement>`). All editing tools — Brush, Eraser, Text, Shape, Clone Stamp — write to the active layer's canvas. Canvas compositing iterates layers front-to-back with per-layer opacity, blend modes, masks, and adjustments.

### Rendering Pipeline

```
drawLayers() in src/lib/rendering/composite.ts
  ├── Background (solid color or checkerboard for transparent)
  ├── For each visible layer (bottom → top):
  │   ├── Apply adjustments to the layer's pixels (src/lib/pixels.ts, cached)
  │   ├── Round corners, layer mask, fill and layer styles
  │   └── Apply blend mode (globalCompositeOperation)
  └── Pixel grid overlay (at 800%+ zoom)
```

### History System

A step keeps references to the layer canvases. A canvas is copied only when it is about to be edited, so unchanged layers cost nothing. Limits: 40 steps and 256 MB.

### Project Format (`.reevimg`)

JSON-based format containing:
- Canvas dimensions and background
- Layer metadata (names, visibility, opacity, blend modes, positions)
- Per-layer pixel data (PNG data URLs)
- Layer masks and adjustments

## Rendering Backends

| Backend | Status | Capabilities |
|---------|--------|-------------|
| Canvas2D | Active (inline) | Full feature set — all blend modes, masks, adjustments, filters |
| WebGL2 | Architecture only | Basic texture compositing — not connected to app rendering |
| WebGPU | Placeholder | Architecture detection — no implementation |

The application renders with the Canvas2D API in `src/lib/rendering/composite.ts`; the screen, export and thumbnails share that code. The renderer abstraction layer (`Canvas2DRenderer`, `WebGLRenderer`, `WebGPURenderer`) exists as infrastructure for future GPU acceleration but is not currently used by the rendering pipeline.

## Tools

| Tool | Shortcut | Description |
|------|----------|-------------|
| Move | V | Move layers on canvas |
| Marquee | M | Rectangular selection |
| Lasso | L | Freehand selection |
| Magic Wand | W | Flood-fill color selection |
| Crop | C | Crop canvas area |
| Eyedropper | I | Pick foreground color |
| Brush | B | Paint with foreground color |
| Eraser | E | Erase layer pixels |
| Clone Stamp | S | `Alt`+click sets the source, then paint |
| Text | T | Add text to layer |
| Shape | U | Draw rectangle, ellipse, or line |
| Hand | H | Pan canvas |
| Zoom | Z | Zoom in/out |

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| `Ctrl/Cmd + C` | Copy |
| `Ctrl/Cmd + X` | Cut |
| `Ctrl/Cmd + V` | Paste |
| `Ctrl/Cmd + A` / `D` | Select all / deselect |
| `Delete` | Clear the selected pixels |
| `Enter` / `Esc` | Apply / cancel crop |
| Arrows | Nudge layer (`Shift`: 10 px) |
| `Ctrl/Cmd + O` | Open Image |
| `Ctrl/Cmd + S` | Save Project |
| `Ctrl/Cmd + E` | Export |
| `Ctrl/Cmd + N` | New Project |
| `Ctrl/Cmd + K` | Search functions |
| `Ctrl/Cmd + 0` | Fit to Screen |
| `Ctrl/Cmd + 1` | Zoom 100% |
| `Ctrl/Cmd + =` | Zoom In |
| `Ctrl/Cmd + -` | Zoom Out |
| `[` / `]` | Brush size decrease / increase |
| Hold `Space` | Temporary Hand tool |

## Export Formats

| Format | Quality Control | Transparency |
|--------|----------------|--------------|
| PNG | Lossless | Supported |
| JPEG | Quality slider (1-100) | Flattened to white |
| WebP | Quality slider (1-100) | Supported |

## Browser Compatibility

- Chrome 90+
- Firefox 90+
- Safari 15+
- Edge 90+
- Mobile browsers with pointer event support

## Third-Party Notice

ReImaage uses **Lucide** icons under the ISC License.
See package.json for the full dependency list.

All AI-assisted features are intentionally excluded from this editor.
No image data is sent to any external server.

---

*Developed in the European Union · Licensed under EUPL-1.2*
