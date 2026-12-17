# Confronto dell'aspetto con la vecchia app

Strumento locale, non fa parte di `npm run test:e2e`. Gli screenshot finiscono in `docs/screenshots/confronto-vecchia-app/`.

1. Servire la vecchia app da una cartella locale (sola lettura, non va pubblicata):
   `python3 -m http.server 8090 --directory /percorso/della/cartella/hanzi`
2. Avviare la nuova app: `npx vite --port 4174 --strictPort`
3. Confrontare: `npx playwright test -c scripts/confronto-vecchia-app/playwright.config.ts`
4. Differenze in percentuale: `python3 scripts/confronto-vecchia-app/diff.py`

I dati sono sintetici (parole comuni del corso, nessun backup reale).
