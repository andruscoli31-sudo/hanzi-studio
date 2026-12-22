// Configurazione dei test end-to-end con Playwright (Chromium, server di sviluppo Vite).
import { defineConfig } from '@playwright/test';

const PORT = 4174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    locale: 'it-IT',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    // E2E_PREVIEW=1 prova l'app compilata (come in produzione) invece del server di sviluppo.
    command: process.env.E2E_PREVIEW
      ? `npx vite build && npx vite preview --port ${PORT} --strictPort`
      : `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    env: { CATALOGO_PROVA: '1' },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
