/** Same as the library's own worker, but with file addresses that the bundler understands. */
import { convertWithCorelEngine } from '@svgsketch/corel/engine';
import icuUrl from '@svgsketch/corel/assets/corel-icu.dat?url';
import wasmUrl from '@svgsketch/corel/assets/corel-engine.wasm?url';

const read = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('A part of the CorelDRAW reader could not be loaded');
  return new Uint8Array(await response.arrayBuffer());
};

self.onmessage = async (event: MessageEvent<ArrayBuffer>) => {
  try {
    const [wasm, icu] = await Promise.all([read(wasmUrl), read(icuUrl)]);
    self.postMessage({ type: 'result', result: await convertWithCorelEngine(new Uint8Array(event.data), wasm, icu) });
  } catch (err) {
    self.postMessage({ type: 'error', code: 'engine-load', message: err instanceof Error ? err.message : 'Failed', diagnostics: [] });
  }
};
