import { defineConfig } from 'vite';

/** The preview of the look, separate from the game: npx vite build -c vite.look.config.mts.
 * LOOK=wildwuchs builds look-wildwuchs.html into dist-look/wildwuchs instead of Glut. */
const slot = process.env.LOOK;
export default defineConfig({
  base: './',
  build: { target: 'es2023', outDir: slot ? `dist-look/${slot}` : 'dist-look', chunkSizeWarningLimit: 1000, assetsInlineLimit: 0, modulePreload: false, rollupOptions: { input: slot ? `look-${slot}.html` : 'look.html', output: { codeSplitting: false } } },
});
