import type { SidebarTab, AssetTab } from '../types/editor';

function createUiState() {
  let quickActionsOpen = $state(true);
  let brushPanelOpen = $state(true);
  let rightSidebarOpen = $state(true);
  let histogramOpen = $state(true);
  let adjustmentsOpen = $state(true);
  let layersOpen = $state(true);
  let historyOpen = $state(true);
  let bottomBarOpen = $state(true);
  let activeSidebarTab = $state<SidebarTab>('Layers');
  let activeAssetTab = $state<AssetTab>('Project');
  let mobileQuickActionsOpen = $state(false);
  let mobileBrushOpen = $state(false);
  let mobileActiveBottomTab = $state<string>('tools');
  let activeQuickAction = $state<string | null>(null);
  let pixelGridOn = $state(false);

  let notifications = $state<Array<{id: number, message: string, type: 'info'|'success'|'error'}>>([]);

  return {
    get quickActionsOpen() { return quickActionsOpen; },
    set quickActionsOpen(v: boolean) { quickActionsOpen = v; },
    get pixelGridOn() { return pixelGridOn; },
    set pixelGridOn(v: boolean) { pixelGridOn = v; },
    get brushPanelOpen() { return brushPanelOpen; },
    set brushPanelOpen(v: boolean) { brushPanelOpen = v; },
    get rightSidebarOpen() { return rightSidebarOpen; },
    set rightSidebarOpen(v: boolean) { rightSidebarOpen = v; },
    get histogramOpen() { return histogramOpen; },
    set histogramOpen(v: boolean) { histogramOpen = v; },
    get adjustmentsOpen() { return adjustmentsOpen; },
    set adjustmentsOpen(v: boolean) { adjustmentsOpen = v; },
    get layersOpen() { return layersOpen; },
    set layersOpen(v: boolean) { layersOpen = v; },
    get historyOpen() { return historyOpen; },
    set historyOpen(v: boolean) { historyOpen = v; },
    get bottomBarOpen() { return bottomBarOpen; },
    set bottomBarOpen(v: boolean) { bottomBarOpen = v; },
    get activeSidebarTab() { return activeSidebarTab; },
    set activeSidebarTab(v: SidebarTab) { activeSidebarTab = v; },
    get activeAssetTab() { return activeAssetTab; },
    set activeAssetTab(v: AssetTab) { activeAssetTab = v; },
    get mobileQuickActionsOpen() { return mobileQuickActionsOpen; },
    set mobileQuickActionsOpen(v: boolean) { mobileQuickActionsOpen = v; },
    get mobileBrushOpen() { return mobileBrushOpen; },
    set mobileBrushOpen(v: boolean) { mobileBrushOpen = v; },
    get mobileActiveBottomTab() { return mobileActiveBottomTab; },
    set mobileActiveBottomTab(v: string) { mobileActiveBottomTab = v; },
    get activeQuickAction() { return activeQuickAction; },
    set activeQuickAction(v: string | null) { activeQuickAction = v; },
    get notifications() { return notifications; },
    set notifications(v: Array<{id: number, message: string, type: 'info'|'success'|'error'}>) { notifications = v; },
    toggleQuickActions() { quickActionsOpen = !quickActionsOpen; },
    toggleBrushPanel() { brushPanelOpen = !brushPanelOpen; },
    toggleRightSidebar() { rightSidebarOpen = !rightSidebarOpen; },
    toggleHistogram() { histogramOpen = !histogramOpen; },
    toggleAdjustments() { adjustmentsOpen = !adjustmentsOpen; },
    toggleLayers() { layersOpen = !layersOpen; },
    toggleHistory() { historyOpen = !historyOpen; },
    toggleBottomBar() { bottomBarOpen = !bottomBarOpen; },
    toggleMobileQuickActions() { mobileQuickActionsOpen = !mobileQuickActionsOpen; },
    toggleMobileBrush() { mobileBrushOpen = !mobileBrushOpen; },
    selectQuickAction(id: string) {
      activeQuickAction = activeQuickAction === id ? null : id;
    },
    closeAll() {
      mobileQuickActionsOpen = false;
      mobileBrushOpen = false;
      activeQuickAction = null;
    },
    addNotification(message: string, type: 'info' | 'success' | 'error') {
      const id = Date.now();
      notifications = [...notifications, { id, message, type }];
    },
    dismissNotification(id: number) {
      notifications = notifications.filter(n => n.id !== id);
    },
  };
}

export const ui = createUiState();
