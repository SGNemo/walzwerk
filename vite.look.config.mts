import { defineConfig } from 'vite';

/** The preview of the look, separate from the game: npx vite build -c vite.look.config.mts */
export default defineConfig({
  base: './',
  build: { target: 'es2023', outDir: 'dist-look', chunkSizeWarningLimit: 1000, assetsInlineLimit: 0, modulePreload: false, rollupOptions: { input: 'look.html', output: { codeSplitting: false } } },
});
