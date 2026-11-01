import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Standalone static package for the G7 honey-viscosity 3D prototype.
// It never writes to dist/.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: 'dist-g7-honey-viscosity-3d',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: fileURLToPath(new URL('./g7-honey-viscosity-3d.html', import.meta.url)),
    },
  },
});
