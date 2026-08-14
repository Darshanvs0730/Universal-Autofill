/**
 * Build the Chrome extension content script and background service worker
 * as fully self-contained IIFE bundles.
 *
 * Chrome content scripts and service workers loaded via manifest.json
 * cannot use ES `import` statements — they must be single bundled files.
 */
import { build } from 'vite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const entries = [
  { name: 'background', entry: resolve(root, 'src/background/bootstrap.ts') },
  { name: 'content', entry: resolve(root, 'src/content-script/bootstrap.ts') },
];

for (const { name, entry } of entries) {
  console.log(`\nBuilding extension script: ${name}...`);
  await build({
    root,
    configFile: false,
    build: {
      outDir: resolve(root, 'dist/assets'),
      emptyOutDir: false,
      lib: {
        entry,
        name,
        formats: ['iife'],
        fileName: () => `${name}.js`,
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
      minify: true,
    },
    logLevel: 'warn',
  });
  console.log(`✓ ${name}.js built`);
}
