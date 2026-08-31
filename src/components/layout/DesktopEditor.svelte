<script lang="ts">
  import TopBar from './TopBar.svelte';
  import LeftToolbar from './LeftToolbar.svelte';
  import RightSidebar from './RightSidebar.svelte';
  import BottomAssetBar from './BottomAssetBar.svelte';
  import QuickActions from '../panels/QuickActions.svelte';
  import BrushPanel from '../panels/BrushPanel.svelte';
  import CanvasWorkspace from '../editor/CanvasWorkspace.svelte';
  import NewProjectModal from '../modals/NewProjectModal.svelte';
  import ImageSizeModal from '../modals/ImageSizeModal.svelte';
  import ExportModal from '../modals/ExportModal.svelte';
  import ShortcutsModal from '../modals/ShortcutsModal.svelte';
  import AboutModal from '../modals/AboutModal.svelte';
  import BlendingOptionsModal from '../modals/BlendingOptionsModal.svelte';
  import BrightnessContrastModal from '../modals/BrightnessContrastModal.svelte';
  import HueSaturationModal from '../modals/HueSaturationModal.svelte';
  import GaussianBlurModal from '../modals/GaussianBlurModal.svelte';
  import CanvasSizeModal from '../modals/CanvasSizeModal.svelte';
  import NotificationsPanel from '../modals/NotificationsPanel.svelte';
  import ConfirmModal from '../modals/ConfirmModal.svelte';
  import AlertModal from '../modals/AlertModal.svelte';
  import InputModal from '../modals/InputModal.svelte';
  import PsdExportModal from '../modals/PsdExportModal.svelte';
  import LevelsModal from '../modals/LevelsModal.svelte';
  import CurvesModal from '../modals/CurvesModal.svelte';
  import RecoveryModal from '../modals/RecoveryModal.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { modals } from '../../stores/modals.svelte';
</script>

<div class="desktop-editor">
  <TopBar />
  <div class="desktop-body">
    <LeftToolbar />
    {#if ui.quickActionsOpen || ui.brushPanelOpen}
      <div class="left-panels">
        {#if ui.quickActionsOpen}
          <QuickActions />
        {/if}
        {#if ui.brushPanelOpen}
          <BrushPanel />
        {/if}
      </div>
    {/if}
    <CanvasWorkspace />
    <RightSidebar />
  </div>
  <BottomAssetBar />
</div>

<NewProjectModal />
<ImageSizeModal />
<ExportModal />
<ShortcutsModal />
<AboutModal />
<BlendingOptionsModal />
<CanvasSizeModal />
<BrightnessContrastModal />
<HueSaturationModal />
<GaussianBlurModal />
<NotificationsPanel />
<ConfirmModal />
<AlertModal />
<InputModal />
<PsdExportModal />
<LevelsModal />
<CurvesModal />
<RecoveryModal recoveryData={modals.recoveryData} />

<style>
  .desktop-editor { display: flex; flex-direction: column; height: 100%; width: 100%; }
  .desktop-body { display: flex; flex: 1; min-height: 0; }
  .left-panels { width: var(--left-panel-width); background: var(--bg-panel); border-right: 1px solid var(--border); overflow-y: auto; overflow-x: hidden; flex-shrink: 0; }
</style>
