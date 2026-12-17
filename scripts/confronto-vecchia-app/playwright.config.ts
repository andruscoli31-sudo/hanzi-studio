// Configurazione del confronto con la vecchia app: solo screenshot, senza server propri (vedi README in questa cartella).
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  reporter: 'list',
  use: { trace: 'off', baseURL: process.env.NEW_URL ?? 'http://localhost:4174/' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
