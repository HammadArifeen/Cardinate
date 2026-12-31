import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [preact(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { target: 'es2022', outDir: mode === 'single' ? 'dist-single' : 'dist', ...(mode === 'single' ? { assetsInlineLimit: 1e8, cssCodeSplit: false } : {}) },
  server: { host: true },
}));
