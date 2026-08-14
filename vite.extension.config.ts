import { defineConfig } from 'vite';
import { resolve } from 'node:path';

/**
 * Separate build config for Chrome extension scripts (background + content).
 * These MUST be fully self-contained — Chrome does NOT allow ES module import
 * statements in content scripts or service workers loaded via manifest.json.
 *
 * We use lib mode per-entry which bundles everything into a single file each.
 */

const entries = [
  { name: 'background', entry: resolve(__dirname, 'src/background/bootstrap.ts') },
  { name: 'content', entry: resolve(__dirname, 'src/content-script/bootstrap.ts') },
];

export default entries.map(({ name, entry }) =>
  defineConfig({
    build: {
      outDir: 'dist/assets',
      emptyOutDir: false,
      lib: {
        entry,
        name,
        formats: ['iife'],
        fileName: () => `${name}.js`,
      },
      rollupOptions: {
        output: {
          // No code splitting — everything inlined into single file
          inlineDynamicImports: true,
        },
      },
    },
  }),
);
