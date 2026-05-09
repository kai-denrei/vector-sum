import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Hosted at https://kai-denrei.github.io/vector-sum/ — base prefix is required for
// asset URLs, manifest scope, and the service worker scope to resolve correctly.
const BASE = '/vector-sum/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Vector ✕ Cohesion Simulator',
        short_name: 'Vectors',
        description:
          'A neutral systems-thinking model of how groups of vector-agents align, fragment, and produce — under varying institutions and friction.',
        start_url: `${BASE}?src=pwa`,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0c0a08',
        theme_color: '#0c0a08',
        categories: ['education', 'productivity'],
        icons: [
          { src: `${BASE}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${BASE}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
          {
            src: `${BASE}icons/icon-maskable.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    host: true,
    port: 5179,
    strictPort: true,
  },
});
