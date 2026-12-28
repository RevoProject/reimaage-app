<script lang="ts">
  /** Every dialog of the application, shared by the desktop and mobile layouts. */
  import NewProjectModal from './NewProjectModal.svelte';
  import ImageSizeModal from './ImageSizeModal.svelte';
  import CanvasSizeModal from './CanvasSizeModal.svelte';
  import ExportModal from './ExportModal.svelte';
  import ShortcutsModal from './ShortcutsModal.svelte';
  import AboutModal from './AboutModal.svelte';
  import BlendingOptionsModal from './BlendingOptionsModal.svelte';
  import BrightnessContrastModal from './BrightnessContrastModal.svelte';
  import HueSaturationModal from './HueSaturationModal.svelte';
  import LevelsModal from './LevelsModal.svelte';
  import CurvesModal from './CurvesModal.svelte';
  import EffectModal from './EffectModal.svelte';
  import NotificationsPanel from './NotificationsPanel.svelte';
  import ConfirmModal from './ConfirmModal.svelte';
  import AlertModal from './AlertModal.svelte';
  import InputModal from './InputModal.svelte';
  import RecoveryModal from './RecoveryModal.svelte';
  import Toasts from '../panels/NotificationsPanel.svelte';

  let root: HTMLDivElement | undefined = $state();

  // Dialogs react to Escape only while they have the focus, so an opened one always gets it.
  $effect(() => {
    if (!root) return;
    const observer = new MutationObserver(changes => {
      for (const node of changes.flatMap(c => [...c.addedNodes])) {
        const dialog = node instanceof HTMLElement ? node.matches('[role="dialog"]') ? node : node.querySelector<HTMLElement>('[role="dialog"]') : null;
        if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
      }
    });
    observer.observe(root, { childList: true });
    return () => observer.disconnect();
  });
</script>

<div bind:this={root}>
  <NewProjectModal />
  <ImageSizeModal />
  <CanvasSizeModal />
  <ExportModal />
  <ShortcutsModal />
  <AboutModal />
  <BlendingOptionsModal />
  <BrightnessContrastModal />
  <HueSaturationModal />
  <LevelsModal />
  <CurvesModal />
  <EffectModal />
  <NotificationsPanel />
  <ConfirmModal />
  <AlertModal />
  <InputModal />
  <RecoveryModal />
  <Toasts />
</div>
