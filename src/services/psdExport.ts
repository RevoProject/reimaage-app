export function isPsdExportSupported(): boolean {
  return false;
}

export async function exportPsd(): Promise<void> {
  throw new Error('PSD export is experimental and not yet available in this MVP. Basic raster layer export is planned for a future version.');
}

export function isPsdImportSupported(): boolean {
  return false;
}

export function getPsdImportMessage(): string {
  return 'PSD import is experimental and not yet available. For the best experience, use .reevimg project files or standard image formats (PNG, JPEG, WebP).';
}
