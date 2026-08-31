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
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
