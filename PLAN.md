# ReImaage — Comprehensive Feature Plan

## Overview
This plan organizes ~30 features into 8 implementation waves, ordered by dependency and impact. Each wave builds on the previous one.

---

## Wave 1: UI Polish & Menu System (Foundation)
*Must be done first — other features depend on these.*

### 1.1 Close button (X) on BottomAssetBar
- Add `×` button to close the bottom bar (similar to other panels)
- Add `bottomBarOpen` toggle already exists in `ui.svelte.ts`

### 1.2 Toggle left panel hides Brushes too
- In `TopBar.svelte` View > Toggle Left Panel, also toggle `ui.brushPanelOpen`
- In `DesktopEditor.svelte`, wrap both QuickActions and BrushPanel in the same visibility

### 1.3 Functional menus: Select, Filter, Adjust, Window
- **Select:** All, Deselect, Inverse, Color Range, Subject, Sky
- **Filter:** Blur > Gaussian, Sharpen > Unsharp Mask, Noise > Reduce, Distort, Stylize
- **Adjust:** Brightness/Contrast, Levels, Curves, Exposure, Vibrance, Hue/Saturation, Color Balance, B&W, Photo Filter
- **Window:** list all panels with checkmarks, toggle visibility. Each entry = panel name, checkmark if open

### 1.4 Close menus on any click / ESC globally
- Add global `mousedown` listener that closes `openMenu` if clicking outside dropdown
- Add global `keydown` ESC listener that closes open menu
- Canvas click should also close menus

### 1.5 Replace browser alerts/confirms with themed modal
- Create `ConfirmModal.svelte` — themed confirm with title, message, OK/Cancel
- Create `AlertModal.svelte` — themed alert with title, message, OK
- Export helper functions: `showConfirm(msg) => Promise<boolean>`, `showAlert(msg) => Promise<void>`
- Replace all `window.confirm()` and `window.alert()` calls

---

## Wave 2: Brush/Eraser UX Overhaul

### 2.1 BrushPanel redesign (Photopea-style)
- Brush preset grid (not just one dropdown) — Soft Round, Hard Round, Soft Flat, Hard Flat, etc.
- Visual brush preview with actual stroke shape (not just a dot)
- Brush stroke preview area showing how brush looks
- Add/remove brush presets button
- Integrate into left panel with modern card-style layout

### 2.2 Live cursor preview on canvas
- When brush/eraser tool is active, show a circle cursor on canvas matching brush size
- Overlay a `<div>` circle on the canvas area that follows the mouse
- Circle size = brush size × zoom scale
- Circle opacity reflects brush opacity
- For eraser, show red-tinted circle

### 2.3 Brush state persistence
- Save brush settings, tool options, active tool, panel states to `localStorage`
- Load on startup
- Use `editor.svelte.ts` and `ui.svelte.ts` `$effect()` to auto-save on changes

### 2.4 Tool icons update based on sub-selection
- Marquee tool icon: changes between RectangleHorizontal (rectangle) and Circle (ellipse) based on `toolOptions.marquee.style`
- Shape tool icon: changes between RectangleHorizontal, Circle, or Minus based on `toolOptions.shape.shapeType`
- Modify `LeftToolbar.svelte` to use dynamic icon mapping based on `editor.toolOptions`

---

## Wave 3: Layer System Enhancements

### 3.1 Layer thumbnails (real previews)
- Each layer renders a mini-canvas thumbnail showing its content
- For image layers: scaled-down version of the image
- For adjustment layers: icon with colored background
- Update `LayerItem.svelte` to show canvas-rendered thumbnail

### 3.2 Blending Options modal (Layer Styles)
- Create `BlendingOptionsModal.svelte` — triggered by double-clicking a layer or "FX" button
- Modern modal with left sidebar list + right detail panel
- **Layer Styles:**
  - Stroke (size, color, position: outside/inside/center)
  - Inner Shadow (angle, distance, size, color, opacity)
  - Inner Glow (size, spread, color, opacity, blend mode)
  - Color Overlay (color, blend mode, opacity)
  - Outer Glow (size, spread, color, opacity, blend mode)
  - Drop Shadow (angle, distance, size, spread, color, opacity)
- Each style has a checkbox toggle + expandable settings
- Non-destructive: styles stored on layer object, applied during render

### 3.3 Round Corners per layer
- Add `borderRadius` property to `Layer` type
- Add "Round Corners" option in layer right-click context menu
- Input field for corner radius value
- Applied as mask during canvas render

### 3.4 Channels & Paths tab content
- **Channels panel:** Show RGB, Red, Green, Blue channel thumbnails with visibility toggles
- **Paths panel:** Show placeholder message "No paths yet" + Create Path button

### 3.5 Mask mode support
- Add `maskEnabled`, `maskData` to Layer type
- Add mask toggle button in layers toolbar
- Canvas render applies mask when drawing layers

---

## Wave 4: Canvas Improvements

### 4.1 Pixel grid at high zoom (2000%+)
- When zoom >= 2000%, draw pixel grid lines on canvas overlay
- Grid lines at every 1px boundary
- Light gray lines (#ccc) on dark pixels, dark lines (#666) on light pixels
- Toggle-able via View menu > "Pixel Grid"

### 4.2 Canvas size changes visible
- When canvas size changes (Image > Canvas Size), render with clip region
- Show old canvas bounds as reference
- Canvas background fills new area

### 4.3 Opacity + blend mode visual effects on canvas
- Each layer's opacity and blend mode affects rendering
- Use `ctx.globalAlpha` for opacity
- Use `ctx.globalCompositeOperation` for blend modes
- Re-render canvas on opacity/blendMode change

### 4.4 Vertical text support
- Add `vertical` boolean to `toolOptions.text`
- Toggle button in TopBar text options
- When vertical, use `ctx.fillText` with per-character vertical positioning
- Or rotate text 90° for CJK-style vertical text

---

## Wave 5: Functional Adjustments & Filters

### 5.1 Brightness/Contrast modal
- `BrightnessContrastModal.svelte` with sliders
- Real-time preview on canvas (apply to display, commit on OK)
- Uses `applyBrightnessContrast()` from `imageUtils.ts`

### 5.2 Levels modal
- Histogram display with 3 input sliders (shadows, midtones, highlights)
- Output levels slider
- Apply via canvas pixel manipulation

### 5.3 Curves modal
- Bezier curve editor on histogram
- Interactive drag points
- Apply via lookup table

### 5.4 Hue/Saturation modal
- Hue shift, Saturation, Lightness sliders
- Colorize option

### 5.5 Filters
- **Gaussian Blur:** radius slider, preview, apply to layer
- **Sharpen / Unsharp Mask:** amount, radius, threshold
- **Noise Reduction:** strength slider
- All implemented via canvas pixel manipulation in `imageUtils.ts`

---

## Wave 6: Move Tool & Alignment

### 6.1 Centering alignment in TopBar
- When Move tool is active, show alignment icons in context bar:
  - Align Left, Center H, Align Right
  - Align Top, Center V, Align Bottom
  - Distribute H, Distribute V
- Each calls canvas transform functions

### 6.2 Distance/measurement guides
- When Move tool is active and dragging, show distance overlays
- Show horizontal/vertical pixel distances between element and canvas edges
- Dashed lines with pixel count labels

---

## Wave 7: Notifications, Persistence & Advanced

### 7.1 Notifications system
- Bell icon in TopBar opens dropdown
- Shows notification list: "Project saved", "Export complete", etc.
- Add `notifications` array to `ui.svelte.ts`
- Auto-dismiss after 5 seconds

### 7.2 LocalStorage persistence
- Save to `localStorage` on every state change (debounced)
- Save: tool options, active tool, panel states, brush settings, loaded fonts
- Load on app init
- Add `saveToStorage()` and `loadFromStorage()` functions

### 7.3 CanvasSize modal (functional)
- Implement the actual `CanvasSizeModal.svelte`
- Different from Image Size: keeps image same size, adds/removes canvas area
- Anchor position selector (9-point grid)
- Preview of new canvas bounds

---

## Wave 8: Mobile & Final Polish

### 8.1 Mobile editor updates
- Mirror desktop features where possible
- Bottom sheet for brush settings
- Touch-friendly layer management

### 8.2 Final UX polish
- Loading states for large operations
- Smooth transitions on panel open/close
- Keyboard shortcut display in menus (already partially done)

---

## File Changes Summary

### New files to create:
```
src/components/modals/ConfirmModal.svelte
src/components/modals/AlertModal.svelte
src/components/modals/BlendingOptionsModal.svelte
src/components/modals/BrightnessContrastModal.svelte
src/components/modals/LevelsModal.svelte
src/components/modals/CurvesModal.svelte
src/components/modals/HueSaturationModal.svelte
src/components/modals/GaussianBlurModal.svelte
src/components/modals/CanvasSizeModal.svelte
src/components/modals/NotificationsPanel.svelte
src/services/alertService.ts
src/services/persistenceService.ts
```

### Files to modify:
```
src/stores/editor.svelte.ts — add layer styles, channels, masks
src/stores/ui.svelte.ts — add notifications, more panel states
src/stores/modals.svelte.ts — add all new modals
src/types/editor.ts — add LayerStyle, Channel, Mask types
src/components/layout/TopBar.svelte — menus, alignment, notifications
src/components/layout/LeftToolbar.svelte — dynamic icons
src/components/layout/DesktopEditor.svelte — new modals
src/components/editor/CanvasWorkspace.svelte — pixel grid, blend modes, cursor preview, measurements
src/components/editor/LayerItem.svelte — thumbnails, round corners, blending options entry
src/components/panels/BrushPanel.svelte — full redesign
src/components/panels/LayersPanel.svelte — channels, paths content
src/components/panels/AdjustmentsPanel.svelte — open adjustment modals
src/components/layout/BottomAssetBar.svelte — close button, remove layer actions
src/app.css — new modal styles, notification styles
```

### Dependencies:
- No new npm packages needed — all implemented with canvas API + existing Svelte/Lucide
- `queryLocalFonts` API for system font loading (browser-native, no polyfill needed)
