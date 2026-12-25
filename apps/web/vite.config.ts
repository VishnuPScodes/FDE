import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';
import { levelIndexPlugin } from './level-index-plugin';

/** Copies the built, still empty index.html to app.html for signed-in routes, before scripts/prerender.mjs fills index.html. */
function appShellPlugin(): Plugin {
  return {
    name: 'fde-app-shell',
    apply: (_config, env) => env.command === 'build' && !env.isSsrBuild,
    writeBundle(options) {
      const dir = options.dir ?? path.resolve(__dirname, 'dist');
      const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      const register = html.includes('registerSW.js') ? '' : '<script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>';
      fs.writeFileSync(path.join(dir, 'app.html'), html.replace('</head>', `<meta name="robots" content="noindex" />${register}</head>`));
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  // Content lives beside apps/, outside Vite's app root. Explicitly allow the
  // monorepo root so on-demand raw Markdown/YAML modules work in dev mode too.
  server: {
    fs: {
      allow: [path.resolve(__dirname, '../..')],
    },
  },
  // PGlite resolves its WASM and database bundle relative to import.meta.url.
  // Vite's dependency pre-bundling breaks those asset URLs in the SQL worker.
  optimizeDeps: {
    exclude: ['@electric-sql/pglite'],
  },
  worker: { format: 'es' },
  plugins: [
    react(),
    levelIndexPlugin(),
    appShellPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      showMaximumFileSizeToCacheInBytesWarning: true,
      workbox: {
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Public pages and files are served as they are; everything else is the signed-in app.
        navigateFallback: '/app.html',
        navigateFallbackDenylist: [/^\/(?:roadmap|what-is-a-forward-deployed-engineer|forward-deployed-engineer-[a-z-]+|privacy|terms)(?:\/|$)/, /\.[a-z0-9]+$/i],
        directoryIndex: null,
        globPatterns: ['**/*.{css,html,ico,png,svg,woff2}'],
        globIgnores: ['**/*.js', 'index.html', 'google*.html', 'og.png', '**/assets/PythonWorkspace-*.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/pyodide\/v314\.0\.7\/full\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pyodide-runtime-v314',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/.*\.(?:js|wasm|data|iso|bin)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'app-code-chunks',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
      manifest: {
        name: 'FDE Learning Platform',
        short_name: 'FDE',
        description: 'Become a Forward Deployed Engineer — free, self-paced, hands-on',
        theme_color: '#0a0c08',
        background_color: '#0a0c08',
        display: 'standalone',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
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
  build: {
    rollupOptions: {
      output: {
        // React is external in the prerender (SSR) build, so it cannot be chunked there.
        manualChunks: isSsrBuild ? undefined : {
          react: ['react', 'react-dom'],
          router: ['react-router-dom'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
}));
