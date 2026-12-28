import { put, readAll } from '../lib/persistence/library';
import { editor } from '../stores/editor.svelte';
import { ui } from '../stores/ui.svelte';

async function register(name: string, file: File) {
  document.fonts.add(await new FontFace(name, await file.arrayBuffer()).load());
  editor.addLoadedFont(name);
}

export async function addFonts(files: File[]) {
  for (const file of files) {
    const name = file.name.replace(/\.[^.]+$/, '');
    try {
      await register(name, file);
    } catch {
      ui.notify(`"${file.name}" is not a usable font.`, 'error');
      continue;
    }
    editor.updateToolOption('text', 'fontFamily', name);
    await put('fonts', { name, file }).catch(err => {
      console.warn('[ReImaage] Font not stored:', err);
      ui.notify(`"${name}" could not be stored and will be gone after you close the page.`, 'info');
    });
  }
}

export async function restoreFonts() {
  for (const { name, file } of await readAll('fonts')) {
    await register(name, file).catch(err => console.warn(`[ReImaage] Font "${name}" could not be restored:`, err));
  }
}
