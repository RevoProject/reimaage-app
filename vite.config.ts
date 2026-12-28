import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // Found only when a file of that kind is opened, which would reload the page during development.
  optimizeDeps: { include: ['ag-psd', 'pdfjs-dist', 'libheif-js/wasm-bundle', 'utif2', 'gifenc', '@svgsketch/corel/browser', '@svgsketch/corel/engine'] },
})
