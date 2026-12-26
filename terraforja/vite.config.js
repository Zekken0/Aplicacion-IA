import { defineConfig } from 'vite';

export default defineConfig({ base: './', build: { target: 'chrome130', chunkSizeWarningLimit: 3000 }, test: { include: ['test/*.test.js'] } });
