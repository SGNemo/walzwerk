import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2023', chunkSizeWarningLimit: 1000 },
  test: { include: ['test/**/*.test.ts'] },
});
