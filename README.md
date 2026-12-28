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
- Brush, Eraser, Clone Stamp (aligned or not), Healing Brush, Gradient, Paint Bucket, and Shape tools
- Text that stays editable after rotating, scaling and saving
- Layer groups, adjustment layers, clipping masks, selecting several layers at once
- Rectangular, Elliptical, Freehand and Polygonal Lasso, and Magic Wand (tolerance, contiguous, all layers) selections
- Selection Add, Subtract, Intersect operations, also with `Shift` and `Alt`; dragging inside a selection moves its outline
- Layer masks with Reveal/Hide painting modes
- Non-destructive adjustments: Brightness, Contrast, Saturation, Hue, Exposure, Vibrance, Levels, Curves, Color Balance, Photo Filter, Channel Mixer, B&W, Invert
- Filters: Gaussian Blur, Unsharp Mask, Clarity, Reduce Noise, Twirl, Pixelate, Sepia, Vintage
- Remove Background by color, for plain backgrounds (starts from the image corners; not AI)
- Layer styles as in Photoshop: Bevel & Emboss, Stroke, Inner and Drop Shadow, Inner and Outer Glow, Satin, Color and Gradient Overlay; round corners
- All 27 Photoshop blend modes, and Pass Through for groups
- Cut, Copy and Paste, also of pictures from and to other programs
- Transform controls (move, resize, rotate)
- Crop tool with aspect ratio presets
- Undo/Redo with named steps (40 steps, 256 MB)
- Open and import PNG, JPEG, WebP, GIF, AVIF, BMP, ICO, SVG, HEIC, TIFF, PDF, Illustrator (`.ai`) and CorelDRAW (`.cdr`); see [Formats](#formats)
- Export PNG, JPEG, WebP, GIF, TIFF, BMP, ICO, PDF, SVG and PSD
- Projects are saved as `.psd`; New Project and Save As can choose the native `.reevimg`
- Import and export layered PSD: groups, adjustment layers, clipping, masks, opacity, blend modes, styles and editable text. What cannot be imported is listed after opening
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
| Rendering | Canvas2D; WebGL2 for color adjustments of large pictures |
| Workers | Web Worker for filters and selections |
| Persistence | IndexedDB (recovery, added images and fonts), localStorage (UI state) |
| Icons | Lucide Svelte |
| Build | Vite + Svelte plugin |
| File formats | ag-psd, pdf.js, libheif, libcdr (WebAssembly), UTIF, gifenc; each loaded on first use |
| Testing | Vitest (unit), Playwright (Chromium and Firefox), svelte-check (typecheck), GitHub Actions |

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
pnpm exec playwright install chromium firefox   # once
pnpm test:browser     # → scenarios in real browsers
```

## Project Structure

```
├── e2e/                      # Browser scenarios
├── src/
│   ├── components/
│   │   ├── editor/           # CanvasWorkspace, LayerItem, ToolOptions, ColorPicker, ContextMenu
│   │   ├── layout/           # TopBar, LeftToolbar, RightSidebar, DesktopEditor, MobileEditor
│   │   ├── panels/           # LayersPanel, BrushPanel, AdjustmentsPanel, HistoryPanel
│   │   └── modals/           # Export, NewProject, Levels, Curves, About, Input, Recovery
│   ├── stores/               # editor.svelte.ts (central state), ui.svelte.ts, modals.svelte.ts
│   ├── services/             # export, file I/O, keyboard shortcuts, image processing
│   ├── lib/
│   │   ├── rendering/        # Compositing, color adjustments on the graphics card
│   │   ├── workers/          # Web Worker for filters, color selection and healing
│   │   ├── layers/           # Layer groups and thumbnails
│   │   └── persistence/      # IndexedDB project recovery, autosave
│   ├── data/                 # Menu definitions, sample layers, tools
│   ├── types/                # TypeScript interfaces
│   └── app.css               # Global dark theme styles
├── PLAN.md                   # Feature implementation roadmap
├── LICENSE                   # EUPL-1.2
└── README.md                 # This file
```

## Architecture

### Per-Layer Editing Model

Each raster layer owns an independent `HTMLCanvasElement` stored in `editor.layerCanvases` (a `Map<string, HTMLCanvasElement>`). All painting tools write to the active layer's canvas. The list of layers is flat and goes from bottom to top; a layer in a group names its `parent`, and the group follows its contents (`src/lib/layers/layerTree.ts`). Text layers also keep their text, style and position, and their canvas is drawn from them. Compositing goes from bottom to top with per-layer opacity, blend modes, masks, and adjustments.

### Rendering Pipeline

```
drawLayers() in src/lib/rendering/composite.ts
  ├── Background (solid color or checkerboard for transparent)
  ├── For each visible layer (bottom → top):
  │   ├── Apply adjustments to the layer's pixels (src/lib/pixels.ts, cached)
  │   ├── Round corners, layer mask, fill and layer styles
  │   ├── Clip the layers above that use this one as a clipping mask
  │   └── Apply blend mode (globalCompositeOperation)
  ├── Adjustment layers change what has been drawn so far; groups draw their contents first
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

## Graphics Card

Color adjustments of pictures above 2 megapixels use WebGL2 on screen (`src/lib/rendering/adjust.ts`). The formulas exist only once, in `src/lib/pixels.ts`: they fill a color table that the graphics card applies. Export always uses the exact calculation, and so does the screen when there is no graphics card.

## Tools

| Tool | Shortcut | Description |
|------|----------|-------------|
| Move | V | Move layers on canvas |
| Marquee | M | Rectangular selection |
| Lasso | L | Freehand or polygonal selection (`Enter` or double-click closes, `Esc` cancels) |
| Magic Wand | W | Selects similar colors |
| Crop | C | Crop canvas area |
| Eyedropper | I | Pick foreground color |
| Brush | B | Paint with foreground color |
| Eraser | E | Erase layer pixels |
| Clone Stamp | S | `Alt`+click sets the source, then paint |
| Healing Brush | J | Like Clone Stamp, but adapts to the color and light of the painted place |
| Gradient | G | Linear or radial; on a mask it fades the layer |
| Paint Bucket | K | Fills an area of similar color |
| Text | T | Add text, or click existing text to edit it |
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
| `Ctrl/Cmd + Alt + Shift + S` | Export |
| `Ctrl/Cmd + N` | New Project (*) |
| `Ctrl/Cmd + T` | Free Transform (*) |
| `Ctrl/Cmd + J` | Layer via Copy |
| `Ctrl/Cmd + G` / `Shift + G` | Group / ungroup layers |
| `Ctrl/Cmd + Alt + G` | Clipping mask |
| `Ctrl/Cmd + E` / `Shift + E` | Merge down / flatten |
| `Ctrl/Cmd + ]` / `[` | Bring forward / send backward |
| `Ctrl/Cmd + L` / `M` / `U` / `B` / `I` | Levels / Curves / Hue / Color Balance / Invert |
| `Ctrl/Cmd + Shift + I` | Invert selection |
| `Alt` / `Ctrl + Delete` | Fill with foreground / background color |
| `X` / `D` | Swap / reset colors |
| `1`–`9`, `0` | Opacity of the painting tool or layer |
| `Alt` + drag | Move a copy of the layer |
| `Ctrl/Cmd + K` | Search functions |
| `Ctrl/Cmd + 0` | Fit to Screen |
| `Ctrl/Cmd + 1` | Zoom 100% |
| `Ctrl/Cmd + =` | Zoom In |
| `Ctrl/Cmd + -` | Zoom Out |
| `[` / `]` | Brush size decrease / increase |
| `Shift + [` / `]` | Softer / harder brush |
| Hold `Space` | Temporary Hand tool |

(*) Browsers keep these keys for themselves in a normal tab. They work when ReImaage is installed as an app.

## Formats

All files are read on your computer. Vector files are drawn as pixels when opened, and each page of a file with several pages becomes a layer.

| Opened format | Notes |
|---------------|-------|
| PSD, PSB | Colors are shown as RGB. Smart objects come in as pictures. Not supported: Knockout, Blend If, Color Lookup layers |
| AI | Only files saved with "Create PDF Compatible File", which is the default in Illustrator |
| CDR, CDT, CMX | Read by libcdr. Complicated effects may be missing; when a version is unknown, the preview stored in the file opens. The first use downloads about 30 MB |
| PDF | Up to 30 pages, no password |
| HEIC, TIFF, SVG, AVIF, GIF | GIF: only the first frame. AVIF depends on the browser |

### Export

| Format | Quality Control | Transparency |
|--------|----------------|--------------|
| PSD | Lossless, with layers | Supported |
| TIFF, PDF, SVG | Lossless; PDF and SVG contain the picture as pixels | Supported |
| GIF | 256 colors | Fully transparent pixels only |
| BMP, ICO | Lossless; ICO has sizes from 16 to 256 | Supported |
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
The readers of file formats and their licenses are listed in [third-party-notices.txt](public/third-party-notices.txt).
See package.json for the full dependency list.

All AI-assisted features are intentionally excluded from this editor.
No image data is sent to any external server.

---

*Developed in the European Union · Licensed under EUPL-1.2*
