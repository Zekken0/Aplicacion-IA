import { defineConfig } from 'vite';
export default defineConfig({ root: 'src', base: './', build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 9000, assetsInlineLimit: 0 } });
