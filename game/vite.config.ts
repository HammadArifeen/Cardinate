import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode, command }) => {
  const single = mode === 'single';
  // Build variables (both optional): VITE_SHARE_URL is the public address used in shared links. VITE_DEMO_STORE=1 adds the
  // stand-in ads and the store where nothing is charged; it is on for the single-file preview and while developing.
  process.env.VITE_DEMO_STORE ||= single || command === 'serve' ? '1' : '0';
  return {
    base: './',
    plugins: [preact(), ...(single ? [viteSingleFile()] : [])],
    build: { target: 'es2022', outDir: single ? 'dist-single' : 'dist', ...(single ? { assetsInlineLimit: 1e8, cssCodeSplit: false } : {}) },
    server: { host: true },
  };
});
