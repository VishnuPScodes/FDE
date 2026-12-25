import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { levelIndexPlugin } from './level-index-plugin';

export default defineConfig({
  plugins: [react(), levelIndexPlugin()],
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    environment: 'jsdom',
    globals: true,
    testTimeout: 20_000,
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'src/test/'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@fde/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@fde/content-schema': path.resolve(
        __dirname,
        '../../packages/content-schema/src/index.ts',
      ),
    },
  },
});
