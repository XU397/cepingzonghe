import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Standalone static package for the G4 cartoon-campus 3D prototype.
// It never writes to the formal dist/.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: 'dist-g4-campus-3d',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: fileURLToPath(new URL('./g4-campus-3d.html', import.meta.url)),
    },
  },
});
