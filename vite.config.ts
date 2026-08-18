import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: '',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: {
        app: resolve(__dirname, 'index.html'),
        extension: resolve(__dirname, 'extension.html'),
        options: resolve(__dirname, 'options.html'),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === 'extension') return 'assets/extension.js';
          if (chunk.name === 'options') return 'assets/options.js';
          if (chunk.name === 'app') return 'assets/app.js';
          return 'assets/[name].js';
        },
        chunkFileNames: (chunk) => {
          if (chunk.name === 'ui') return 'assets/extension-ui.js';
          if (chunk.name === 'app') return 'assets/app.js';
          return 'assets/[name].js';
        },
        assetFileNames: (assetInfo) => {
          const name = assetInfo.name ?? '';
          if (name.includes('ui.css')) return 'assets/extension-ui.css';
          if (name.includes('App.css')) return 'assets/app.css';
          if (name.includes('options.css')) return 'assets/options.css';
          return 'assets/[name][extname]';
        },
      },
    },
  },
});
