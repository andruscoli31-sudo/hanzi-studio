<!-- Registro delle modifiche del progetto, una voce per versione. -->

# Changelog

## 0.1.0 — Fase 0: fondamenta

- Progetto Vite + React + TypeScript con React Router, react-i18next (italiano e inglese), lucide-react.
- Shell di navigazione con le cinque aree (Oggi, Allenamento, Immersione, Archivio, Statistiche): barra in basso su telefono, barra laterale su schermo largo; profilo e impostazioni nell'intestazione; prop `immersive` predisposta sul layout.
- Ogni area è raggiungibile da URL diretto (con `404.html` per GitHub Pages) e mostra un segnaposto tradotto.
- Design token in CSS (colori, spaziature, raggi, tipografia), tema chiaro/scuro con scelta manuale salvata, contrasto WCAG AA verificato da un test, focus visibile, rispetto di `prefers-reduced-motion`.
- Font Inter e Noto Sans SC (OFL) in locale, a sottoinsiemi, senza Google Fonts.
- Impostazioni funzionanti: lingua, tema, informazioni (versione, data di build, commit, connessione) e diagnostica di archiviazione su IndexedDB.
- PWA: manifest, icone (192, 512, maskable), service worker con precache di app shell e font, avviso discreto di nuova versione (nessun aggiornamento forzato).
- Qualità: ESLint, Prettier, typecheck, test Vitest (versione, lingua, tema, contrasto, diagnostica storage).
- CI (lint, formato, typecheck, test, build) e deploy su GitHub Pages dal solo ramo `main`.
- Documentazione: README, CLAUDE.md.
