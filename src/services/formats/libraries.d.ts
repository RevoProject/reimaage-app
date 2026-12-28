/** Types for libraries that come without them, only as far as they are used. */
declare module 'libheif-js/wasm-bundle' {
  interface HeifImage {
    is_primary(): boolean;
    get_width(): number;
    get_height(): number;
    display(target: ImageData, done: (result: ImageData | null) => void): void;
    free(): void;
  }
  const libheif: { HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[] } };
  export default libheif;
}
declare module 'gifenc' {
  type Palette = number[][];
  export function GIFEncoder(): { writeFrame(index: Uint8Array, w: number, h: number, options: { palette: Palette; transparent?: boolean; transparentIndex?: number }): void; finish(): void; bytes(): Uint8Array<ArrayBuffer> };
  export function quantize(rgba: Uint8ClampedArray, colors: number, options?: { format?: string; oneBitAlpha?: boolean | number }): Palette;
  export function applyPalette(rgba: Uint8ClampedArray, palette: Palette, format?: string): Uint8Array;
}
