function createModalState() {
  let newProjectOpen = $state(false);
  let imageSizeOpen = $state(false);
  let canvasSizeOpen = $state(false);
  let exportOpen = $state(false);
  let shortcutsOpen = $state(false);
  let aboutOpen = $state(false);
  let renameLayerId = $state<string | null>(null);

  let brightnessOpen = $state(false);
  let levelsOpen = $state(false);
  let curvesOpen = $state(false);
  let exposureOpen = $state(false);
  let vibranceOpen = $state(false);
  let hueSatOpen = $state(false);
  let colorBalanceOpen = $state(false);
  let bwOpen = $state(false);
  let photoFilterOpen = $state(false);

  let gaussianBlurOpen = $state(false);
  let unsharpMaskOpen = $state(false);
  let reduceNoiseOpen = $state(false);

  let blendingOptionsOpen = $state(false);
  let layerStyleId = $state<string | null>(null);

  let confirmOpen = $state(false);
  let confirmMessage = $state('');
  let confirmResolve = $state<((v: boolean) => void) | null>(null);

  let alertOpen = $state(false);
  let alertMessage = $state('');
  let alertResolve = $state<(() => void) | null>(null);

  let notificationsOpen = $state(false);

  let psdExportOpen = $state(false);

  let recoveryOpen = $state(false);
  let recoveryData = $state('');

  let inputOpen = $state(false);
  let inputTitle = $state('');
  let inputValue = $state('');
  let inputPlaceholder = $state('');
  let inputType = $state<'text' | 'number'>('text');
  let inputMin = $state<string | undefined>(undefined);
  let inputMax = $state<string | undefined>(undefined);
  let inputResolve = $state<((v: string | null) => void) | null>(null);

  return {
    get newProjectOpen() { return newProjectOpen; },
    set newProjectOpen(v: boolean) { newProjectOpen = v; },
    get imageSizeOpen() { return imageSizeOpen; },
    set imageSizeOpen(v: boolean) { imageSizeOpen = v; },
    get canvasSizeOpen() { return canvasSizeOpen; },
    set canvasSizeOpen(v: boolean) { canvasSizeOpen = v; },
    get exportOpen() { return exportOpen; },
    set exportOpen(v: boolean) { exportOpen = v; },
    get shortcutsOpen() { return shortcutsOpen; },
    set shortcutsOpen(v: boolean) { shortcutsOpen = v; },
    get aboutOpen() { return aboutOpen; },
    set aboutOpen(v: boolean) { aboutOpen = v; },
    get renameLayerId() { return renameLayerId; },
    set renameLayerId(v: string | null) { renameLayerId = v; },

    get brightnessOpen() { return brightnessOpen; },
    set brightnessOpen(v: boolean) { brightnessOpen = v; },
    get levelsOpen() { return levelsOpen; },
    set levelsOpen(v: boolean) { levelsOpen = v; },
    get curvesOpen() { return curvesOpen; },
    set curvesOpen(v: boolean) { curvesOpen = v; },
    get exposureOpen() { return exposureOpen; },
    set exposureOpen(v: boolean) { exposureOpen = v; },
    get vibranceOpen() { return vibranceOpen; },
    set vibranceOpen(v: boolean) { vibranceOpen = v; },
    get hueSatOpen() { return hueSatOpen; },
    set hueSatOpen(v: boolean) { hueSatOpen = v; },
    get colorBalanceOpen() { return colorBalanceOpen; },
    set colorBalanceOpen(v: boolean) { colorBalanceOpen = v; },
    get bwOpen() { return bwOpen; },
    set bwOpen(v: boolean) { bwOpen = v; },
    get photoFilterOpen() { return photoFilterOpen; },
    set photoFilterOpen(v: boolean) { photoFilterOpen = v; },

    get gaussianBlurOpen() { return gaussianBlurOpen; },
    set gaussianBlurOpen(v: boolean) { gaussianBlurOpen = v; },
    get unsharpMaskOpen() { return unsharpMaskOpen; },
    set unsharpMaskOpen(v: boolean) { unsharpMaskOpen = v; },
    get reduceNoiseOpen() { return reduceNoiseOpen; },
    set reduceNoiseOpen(v: boolean) { reduceNoiseOpen = v; },

    get blendingOptionsOpen() { return blendingOptionsOpen; },
    set blendingOptionsOpen(v: boolean) { blendingOptionsOpen = v; },
    get blendingOptionsLayerId() { return layerStyleId; },
    set blendingOptionsLayerId(v: string | null) { layerStyleId = v; },
    get layerStyleId() { return layerStyleId; },
    set layerStyleId(v: string | null) { layerStyleId = v; },

    get confirmOpen() { return confirmOpen; },
    set confirmOpen(v: boolean) { confirmOpen = v; },
    get confirmMessage() { return confirmMessage; },
    set confirmMessage(v: string) { confirmMessage = v; },
    get confirmResolve() { return confirmResolve; },
    set confirmResolve(v: ((v: boolean) => void) | null) { confirmResolve = v; },

    get alertOpen() { return alertOpen; },
    set alertOpen(v: boolean) { alertOpen = v; },
    get alertMessage() { return alertMessage; },
    set alertMessage(v: string) { alertMessage = v; },
    get alertResolve() { return alertResolve; },
    set alertResolve(v: (() => void) | null) { alertResolve = v; },

    get notificationsOpen() { return notificationsOpen; },
    set notificationsOpen(v: boolean) { notificationsOpen = v; },

    get psdExportOpen() { return psdExportOpen; },
    set psdExportOpen(v: boolean) { psdExportOpen = v; },

    get recoveryOpen() { return recoveryOpen; },
    set recoveryOpen(v: boolean) { recoveryOpen = v; },
    get recoveryData() { return recoveryData; },
    set recoveryData(v: string) { recoveryData = v; },

    get inputOpen() { return inputOpen; },
    set inputOpen(v: boolean) { inputOpen = v; },
    get inputTitle() { return inputTitle; },
    set inputTitle(v: string) { inputTitle = v; },
    get inputValue() { return inputValue; },
    set inputValue(v: string) { inputValue = v; },
    get inputPlaceholder() { return inputPlaceholder; },
    set inputPlaceholder(v: string) { inputPlaceholder = v; },
    get inputType() { return inputType; },
    set inputType(v: 'text' | 'number') { inputType = v; },
    get inputMin() { return inputMin; },
    set inputMin(v: string | undefined) { inputMin = v; },
    get inputMax() { return inputMax; },
    set inputMax(v: string | undefined) { inputMax = v; },

    showInput(opts: { title: string; value: string; placeholder?: string; type?: 'text' | 'number'; min?: string; max?: string }): Promise<string | null> {
      return new Promise(resolve => {
        inputTitle = opts.title;
        inputValue = opts.value;
        inputPlaceholder = opts.placeholder ?? '';
        inputType = opts.type ?? 'text';
        inputMin = opts.min;
        inputMax = opts.max;
        inputOpen = true;
        inputResolve = resolve;
      });
    },
    resolveInput(value: string | null) {
      inputOpen = false;
      inputResolve?.(value);
      inputResolve = null;
    },

    showConfirm(msg: string): Promise<boolean> {
      return new Promise(resolve => {
        confirmMessage = msg;
        confirmOpen = true;
        confirmResolve = resolve;
      });
    },
    resolveConfirm(v: boolean) {
      confirmOpen = false;
      confirmResolve?.(v);
      confirmResolve = null;
    },
    showAlert(msg: string): Promise<void> {
      return new Promise(resolve => {
        alertMessage = msg;
        alertOpen = true;
        alertResolve = resolve;
      });
    },
    resolveAlert() {
      alertOpen = false;
      alertResolve?.();
      alertResolve = null;
    },

    closeAll() {
      newProjectOpen = false;
      imageSizeOpen = false;
      canvasSizeOpen = false;
      exportOpen = false;
      shortcutsOpen = false;
      aboutOpen = false;
      renameLayerId = null;
      brightnessOpen = false;
      levelsOpen = false;
      curvesOpen = false;
      exposureOpen = false;
      vibranceOpen = false;
      hueSatOpen = false;
      colorBalanceOpen = false;
      bwOpen = false;
      photoFilterOpen = false;
      gaussianBlurOpen = false;
      unsharpMaskOpen = false;
      reduceNoiseOpen = false;
      blendingOptionsOpen = false;
      layerStyleId = null;
      confirmOpen = false;
      alertOpen = false;
      notificationsOpen = false;
      psdExportOpen = false;
      recoveryOpen = false;
      recoveryData = '';
      inputOpen = false;
      inputResolve = null;
    },
  };
}

export const modals = createModalState();
