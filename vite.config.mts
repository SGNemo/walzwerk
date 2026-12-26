import { readFile, rm, writeFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Puts styles, fonts and code into index.html, so that the game is one file that runs anywhere. */
const oneFile: Plugin = {
  name: 'one-file',
  // On the finished files, because Vite still fills in placeholders after generateBundle.
  async writeBundle({ dir }, bundle) {
    let html = await readFile(`${dir}/index.html`, 'utf8');
    for (const name of Object.keys(bundle)) {
      if (name === 'index.html') continue;
      const text = await readFile(`${dir}/${name}`, 'utf8'), code = name.endsWith('.js');
      const tag = new RegExp(code ? `<script[^>]*src="[^"]*${name}"[^>]*></script>` : `<link[^>]*href="[^"]*${name}"[^>]*>`);
      if (!tag.test(html)) throw new Error(`${name} is not used by index.html directly`);
      html = html.replace(tag, () => (code ? `<script type="module">${text.replaceAll('</script', '<\\/script')}</script>` : `<style>${text}</style>`));
      await rm(`${dir}/${name}`);
    }
    await rm(`${dir}/assets`, { recursive: true, force: true });
    await writeFile(`${dir}/index.html`, html);
  },
};

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [oneFile] : [],
  build: {
    target: 'es2023', chunkSizeWarningLimit: 1000, assetsInlineLimit: 0,
    ...(mode === 'single' && { outDir: 'dist-single', assetsInlineLimit: 1e6, modulePreload: false, rollupOptions: { output: { codeSplitting: false } } }),
  },
  test: { include: ['test/**/*.test.ts'] },
}));
