// Configurazione di Vite: base del percorso, PWA, costanti di build e test.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import type { Connect, Plugin } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));

function commitBreve(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'sconosciuto';
  }
}

// In locale la base è "/", in produzione (GitHub Pages) si imposta VITE_BASE=/hanzi-studio/.
const base = process.env.VITE_BASE ?? '/';

/**
 * Catalogo sintetico per i test end-to-end (`CATALOGO_PROVA=1`, impostata da playwright.config.ts): i contenuti
 * veri possono crescere senza cambiare i test. Non tocca mai la build.
 */
function catalogoDiProva(): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const path = (req.url ?? '').split('?')[0];
    const at = Math.max(path.indexOf('/catalogo/'), path.indexOf('/voci/indice.json'));
    const file = new URL(`./src/test/fixtures${path.slice(at)}`, import.meta.url);
    if (at < 0 || !path.endsWith('.json') || !existsSync(file)) return next();
    res.setHeader('Content-Type', 'application/json');
    res.end(readFileSync(file));
  };
  const enabled = !!process.env.CATALOGO_PROVA;
  return {
    name: 'catalogo-di-prova',
    configureServer: (server) => void (enabled && server.middlewares.use(serve)),
    configurePreviewServer: (server) => void (enabled && server.middlewares.use(serve)),
  };
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
    __COMMIT__: JSON.stringify(commitBreve()),
  },
  plugins: [
    react(),
    catalogoDiProva(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'icons/icon.svg'],
      manifest: {
        name: 'Hanzi Studio',
        short_name: 'Hanzi',
        description: 'App per lo studio del cinese mandarino',
        lang: 'it',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#fafaf9',
        theme_color: '#0f766e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        // I file del catalogo (JSON) non sono nella precache: li scarica e li tiene src/data/catalogo.ts.
        // Relazioni da Wiktionary (6 MB, caricate solo dalla pagina di importazione): non nella precache.
        globIgnores: ['**/relazioni-wiktionary-zh*.js'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        // Dati dei tratti (un file per carattere, 47 MB in tutto): non nella precache, ma tenuti alla prima
        // lettura, così i caratteri già usati restano disponibili offline.
        runtimeCaching: [
          // Dizionario di jieba (WebAssembly, circa 4 MB): alla prima lettura, poi offline.
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hanzi-jieba',
              expiration: { maxEntries: 4 },
            },
          },
          // Relazioni da Wiktionary: alla prima importazione, poi disponibili offline.
          {
            urlPattern: ({ url }) => /relazioni-wiktionary-zh.*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hanzi-relazioni',
              expiration: { maxEntries: 2 },
            },
          },
          // Registrazioni delle parole (un file per parola): alla prima lettura, poi offline.
          {
            urlPattern: ({ url }) => /\/voci\/.*\.mp3$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hanzi-voci',
              expiration: { maxEntries: 12000 },
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.endsWith('/voci/indice.json'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'hanzi-voci-indice' },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/strokes/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hanzi-strokes',
              expiration: { maxEntries: 12000 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
