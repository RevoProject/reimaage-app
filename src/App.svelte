<script lang="ts">
  import { onMount } from 'svelte';
  import DesktopEditor from './components/layout/DesktopEditor.svelte';
  import MobileEditor from './components/layout/MobileEditor.svelte';
  import { registerKeyboardShortcuts, unregisterKeyboardShortcuts } from './services/keyboardShortcuts';
  import { loadState, saveState } from './services/persistenceService';
  import { restoreFonts } from './services/userFonts';
  import { editor } from './stores/editor.svelte';
  import { ui } from './stores/ui.svelte';
  import { modals } from './stores/modals.svelte';

  let isMobile = $state(false);
  let saveTimeout: ReturnType<typeof setTimeout> | null = null;

  function warnUnsaved(e: BeforeUnloadEvent) {
    if (editor.projectModified) e.preventDefault();
  }

  function checkBreakpoint() {
    isMobile = window.innerWidth <= 768;
  }

  function debouncedSave() {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      saveState({
        activeTool: editor.activeTool,
        toolOptions: editor.toolOptions,
        fgColor: editor.fgColor,
        bgColor: editor.bgColor,
        quickActionsOpen: ui.quickActionsOpen,
        brushPanelOpen: ui.brushPanelOpen,
        rightSidebarOpen: ui.rightSidebarOpen,
        histogramOpen: ui.histogramOpen,
        adjustmentsOpen: ui.adjustmentsOpen,
        layersOpen: ui.layersOpen,
        bottomBarOpen: ui.bottomBarOpen,
        historyOpen: ui.historyOpen,
        // Uploaded fonts are stored with their files (userFonts.ts); only names of system fonts belong here.
        loadedFonts: editor.loadedFonts.filter(name => ![...document.fonts].some(f => f.family.replace(/["']/g, '') === name)),
      });
    }, 500);
  }

  onMount(() => {
    checkBreakpoint();
    window.addEventListener('resize', checkBreakpoint);
    window.addEventListener('beforeunload', warnUnsaved);
    registerKeyboardShortcuts();

    const saved = loadState();
    if (saved) {
      editor.setActiveTool(saved.activeTool as any);
      editor.toolOptions = Object.fromEntries(Object.entries(editor.toolOptions).map(([tool, options]) => [tool, { ...options, ...saved.toolOptions[tool] }]));
      editor.fgColor = saved.fgColor;
      editor.bgColor = saved.bgColor;
      ui.quickActionsOpen = saved.quickActionsOpen;
      ui.brushPanelOpen = saved.brushPanelOpen;
      ui.rightSidebarOpen = saved.rightSidebarOpen;
      ui.histogramOpen = saved.histogramOpen;
      ui.adjustmentsOpen = saved.adjustmentsOpen;
      ui.layersOpen = saved.layersOpen;
      ui.bottomBarOpen = saved.bottomBarOpen;
      ui.historyOpen = saved.historyOpen ?? true;
      editor.loadedFonts = saved.loadedFonts;
    }

    restoreFonts().catch(err => console.warn('[ReImaage] Stored fonts unavailable:', err));

    // Check for recovery data (async, non-blocking)
    import('./lib/persistence/projectRecovery').then(({ loadRecoveryData }) => {
      loadRecoveryData().then((data) => {
        if (data) {
          modals.recoveryOpen = true;
          modals.recoveryData = data;
        }
      }).catch(() => {});
    }).catch(() => {});

    return () => {
      window.removeEventListener('resize', checkBreakpoint);
      window.removeEventListener('beforeunload', warnUnsaved);
      unregisterKeyboardShortcuts();
      if (saveTimeout) clearTimeout(saveTimeout);
    };
  });

  $effect(() => {
    editor.activeTool;
    editor.toolOptions;
    editor.fgColor;
    editor.bgColor;
    ui.quickActionsOpen;
    ui.brushPanelOpen;
    ui.rightSidebarOpen;
    ui.histogramOpen;
    ui.adjustmentsOpen;
    ui.layersOpen;
    ui.bottomBarOpen;
    ui.historyOpen;
    editor.loadedFonts;
    debouncedSave();
  });
</script>

{#if isMobile}
  <MobileEditor />
{:else}
  <DesktopEditor />
{/if}
