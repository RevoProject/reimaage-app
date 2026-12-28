const STORAGE_KEY = 'reimage-state';

interface SavedState {
  activeTool: string;
  toolOptions: Record<string, any>;
  fgColor: string;
  bgColor: string;
  quickActionsOpen: boolean;
  brushPanelOpen: boolean;
  rightSidebarOpen: boolean;
  histogramOpen: boolean;
  adjustmentsOpen: boolean;
  layersOpen: boolean;
  bottomBarOpen: boolean;
  historyOpen?: boolean;
  loadedFonts: string[];
}

export function saveState(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function loadState(): SavedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 1_000_000) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const state = value as Partial<SavedState>;
    if (typeof state.activeTool !== 'string' || typeof state.fgColor !== 'string' || typeof state.bgColor !== 'string' ||
        !state.toolOptions || typeof state.toolOptions !== 'object' || !Array.isArray(state.loadedFonts) ||
        state.loadedFonts.some(font => typeof font !== 'string' || font.length > 200)) return null;
    return state as SavedState;
  } catch {
    return null;
  }
}
