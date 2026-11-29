import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { offlinePlugin } from './tools/offline/sw-plugin.ts';

export default defineConfig({
  base: './',
  plugins: [preact(), offlinePlugin()],
  build: {
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
  },
});
