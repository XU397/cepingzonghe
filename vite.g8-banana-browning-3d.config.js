import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Standalone static package for the G8 banana-browning 3D prototype.
// It never writes to the production dist/ directory.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: 'dist-g8-banana-browning-3d',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: fileURLToPath(new URL('./g8-banana-browning-3d.html', import.meta.url)),
    },
  },
});
