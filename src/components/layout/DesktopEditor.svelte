<script lang="ts">
  import TopBar from './TopBar.svelte';
  import LeftToolbar from './LeftToolbar.svelte';
  import RightSidebar from './RightSidebar.svelte';
  import BottomAssetBar from './BottomAssetBar.svelte';
  import QuickActions from '../panels/QuickActions.svelte';
  import BrushPanel from '../panels/BrushPanel.svelte';
  import CanvasWorkspace from '../editor/CanvasWorkspace.svelte';
  import Modals from '../modals/Modals.svelte';
  import { ui } from '../../stores/ui.svelte';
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

<Modals />

<style>
  .desktop-editor { display: flex; flex-direction: column; height: 100%; width: 100%; }
  .desktop-body { display: flex; flex: 1; min-height: 0; }
  .left-panels { width: var(--left-panel-width); background: var(--bg-panel); border-right: 1px solid var(--border); overflow-y: auto; overflow-x: hidden; flex-shrink: 0; }
</style>
