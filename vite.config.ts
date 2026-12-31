import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    target: 'safari15',
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
});
